import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    CreateInstallmentGroupSplitsBody,
    CreateSplitBody,
    ListSplitsQuery,
    UpdateSplitBody,
    UpdateSplitStatusBody,
} from '../middlewares/splitValidation.js';
import { formatDateOnly } from './InvoiceService.js';

const splitSelect = {
    id: true,
    transactionId: true,
    personName: true,
    amountCents: true,
    isReimbursable: true,
    reimbursementStatus: true,
    receivedAt: true,
    createdAt: true,
    transaction: {
        select: {
            id: true,
            description: true,
            type: true,
            amountCents: true,
            installmentNumber: true,
            totalInstallments: true,
            installmentGroupId: true,
            transactionDate: true,
            dueDate: true,
            status: true,
            account: {
                select: {
                    id: true,
                    name: true,
                    type: true,
                },
            },
            invoice: {
                select: {
                    id: true,
                    referenceYear: true,
                    referenceMonth: true,
                    dueDate: true,
                    status: true,
                },
            },
        },
    },
} as const;

type SplitWithRelations = Prisma.TransactionSplitGetPayload<{
    select: typeof splitSelect;
}>;

function parseReceivedAt(value?: string | null): Date {
    if (!value) {
        return new Date();
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return new Date(`${value}T12:00:00.000Z`);
    }

    return new Date(value);
}

function formatSplit(split: SplitWithRelations) {
    return {
        id: split.id,
        transactionId: split.transactionId,
        personName: split.personName,
        amountCents: split.amountCents,
        isReimbursable: split.isReimbursable,
        reimbursementStatus: split.reimbursementStatus,
        receivedAt: split.receivedAt ? split.receivedAt.toISOString() : null,
        createdAt: split.createdAt.toISOString(),
        transaction: {
            ...split.transaction,
            transactionDate: formatDateOnly(split.transaction.transactionDate),
            dueDate: formatDateOnly(split.transaction.dueDate),
            invoice: split.transaction.invoice
                ? {
                    ...split.transaction.invoice,
                    dueDate: formatDateOnly(split.transaction.invoice.dueDate),
                }
                : null,
        },
    };
}

// ==================== OPERAÇÕES DE RATEIOS ====================

export async function listSplitsService(
    userId: string,
    query: ListSplitsQuery,
) {
    const {
        personName,
        reimbursementStatus,
        isReimbursable,
        month,
        transactionId,
        invoiceId,
        installmentGroupId,
        page,
        pageSize,
    } = query;

    const transactionWhere: Prisma.TransactionWhereInput = {
        userId,
        ...(invoiceId && { invoiceId }),
        ...(installmentGroupId && { installmentGroupId }),
    };

    if (month) {
        const [year, monthNumber] = month.split('-').map(Number);
        transactionWhere.dueDate = {
            gte: new Date(Date.UTC(year, monthNumber - 1, 1)),
            lt: new Date(Date.UTC(year, monthNumber, 1)),
        };
    }

    const where: Prisma.TransactionSplitWhereInput = {
        transaction: transactionWhere,
        ...(personName && {
            personName: { contains: personName, mode: 'insensitive' },
        }),
        ...(reimbursementStatus && { reimbursementStatus }),
        ...(isReimbursable !== undefined && { isReimbursable }),
        ...(transactionId && { transactionId }),
    };

    const summaryWhere: Prisma.TransactionSplitWhereInput = {
        ...where,
        transaction: {
            ...transactionWhere,
            status: { not: 'CANCELLED' },
        },
    };

    const [splits, total, summaryRows] = await Promise.all([
        prisma.transactionSplit.findMany({
            where,
            select: splitSelect,
            orderBy: [
                { transaction: { dueDate: 'desc' } },
                { createdAt: 'desc' },
            ],
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.transactionSplit.count({ where }),
        prisma.transactionSplit.findMany({
            where: summaryWhere,
            select: {
                personName: true,
                amountCents: true,
                isReimbursable: true,
                reimbursementStatus: true,
            },
        }),
    ]);

    let totalAmountCents = 0;
    let totalReimbursableCents = 0;
    let pendingReimbursementCents = 0;
    let receivedReimbursementCents = 0;

    const personMap = new Map<
        string,
        {
            personName: string;
            splitsCount: number;
            totalAmountCents: number;
            reimbursableAmountCents: number;
            pendingReimbursementCents: number;
            receivedReimbursementCents: number;
        }
    >();

    for (const row of summaryRows) {
        totalAmountCents += row.amountCents;

        const reimbursable = row.isReimbursable ? row.amountCents : 0;
        const pending =
            row.isReimbursable && row.reimbursementStatus === 'PENDING'
                ? row.amountCents
                : 0;
        const received =
            row.isReimbursable && row.reimbursementStatus === 'RECEIVED'
                ? row.amountCents
                : 0;

        totalReimbursableCents += reimbursable;
        pendingReimbursementCents += pending;
        receivedReimbursementCents += received;

        const key = row.personName.trim().toLowerCase();
        const existing = personMap.get(key);

        if (existing) {
            existing.splitsCount += 1;
            existing.totalAmountCents += row.amountCents;
            existing.reimbursableAmountCents += reimbursable;
            existing.pendingReimbursementCents += pending;
            existing.receivedReimbursementCents += received;
        } else {
            personMap.set(key, {
                personName: row.personName.trim(),
                splitsCount: 1,
                totalAmountCents: row.amountCents,
                reimbursableAmountCents: reimbursable,
                pendingReimbursementCents: pending,
                receivedReimbursementCents: received,
            });
        }
    }

    const byPerson = [...personMap.values()].sort(
        (a, b) =>
            b.pendingReimbursementCents - a.pendingReimbursementCents ||
            a.personName.localeCompare(b.personName, 'pt-BR'),
    );

    return {
        splits: splits.map(formatSplit),
        pagination: {
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        },
        summary: {
            totalAmountCents,
            totalReimbursableCents,
            pendingReimbursementCents,
            receivedReimbursementCents,
        },
        byPerson,
    };
}

export async function getSplitByIdService(userId: string, splitId: string) {
    const split = await prisma.transactionSplit.findFirst({
        where: {
            id: splitId,
            transaction: { userId },
        },
        select: splitSelect,
    });

    if (!split) {
        throw new AppError('Rateio não encontrado.', 404);
    }

    return formatSplit(split);
}

export async function createSplitService(
    userId: string,
    body: CreateSplitBody,
) {
    const {
        transactionId,
        personName,
        amountCents,
        isReimbursable,
        reimbursementStatus,
        receivedAt,
    } = body;

    const created = await prisma.$transaction(async (tx) => {
        const transaction = await tx.transaction.findFirst({
            where: { id: transactionId, userId },
            select: {
                id: true,
                type: true,
                status: true,
                amountCents: true,
                splits: {
                    select: { amountCents: true },
                },
            },
        });

        if (!transaction) {
            throw new AppError('Lançamento não encontrado.', 404);
        }

        if (transaction.type !== 'EXPENSE') {
            throw new AppError(
                'Rateios só podem ser vinculados a lançamentos do tipo EXPENSE.',
                400,
            );
        }

        if (transaction.status === 'CANCELLED') {
            throw new AppError(
                'Não é possível criar rateio em um lançamento cancelado.',
                400,
            );
        }

        const existingSplitsTotal = transaction.splits.reduce(
            (acc, item) => acc + item.amountCents,
            0,
        );

        if (existingSplitsTotal + amountCents > transaction.amountCents) {
            const availableCents = Math.max(
                0,
                transaction.amountCents - existingSplitsTotal,
            );
            throw new AppError(
                `A soma dos rateios ultrapassa o valor da despesa. Saldo disponível para rateio neste lançamento: ${availableCents} centavos.`,
                400,
            );
        }

        return tx.transactionSplit.create({
            data: {
                transactionId,
                personName,
                amountCents,
                isReimbursable,
                reimbursementStatus: isReimbursable ? reimbursementStatus : 'PENDING',
                receivedAt:
                    isReimbursable && reimbursementStatus === 'RECEIVED'
                        ? parseReceivedAt(receivedAt)
                        : null,
            },
            select: splitSelect,
        });
    });

    return formatSplit(created);
}

/**
 * Replica um rateio/reembolso para todas as parcelas (ou apenas as pendentes)
 * de um InstallmentGroup dentro de uma única transação atômica.
 */
export async function createInstallmentGroupSplitsService(
    userId: string,
    groupId: string,
    body: CreateInstallmentGroupSplitsBody,
) {
    const { personName, mode, amountCents, percentage, scope, isReimbursable } =
        body;

    return prisma.$transaction(
        async (tx) => {
            const group = await tx.installmentGroup.findFirst({
                where: { id: groupId, userId },
                include: {
                    transactions: {
                        where: {
                            status:
                                scope === 'pending'
                                    ? { in: ['PENDING', 'OVERDUE'] }
                                    : { not: 'CANCELLED' },
                        },
                        select: {
                            id: true,
                            amountCents: true,
                            installmentNumber: true,
                            totalInstallments: true,
                            splits: {
                                select: { amountCents: true },
                            },
                        },
                        orderBy: { installmentNumber: 'asc' },
                    },
                },
            });

            if (!group) {
                throw new AppError('Grupo de parcelamento não encontrado.', 404);
            }

            if (group.transactions.length === 0) {
                throw new AppError(
                    scope === 'pending'
                        ? 'Não existem parcelas pendentes neste parcelamento para aplicar o rateio.'
                        : 'Não existem parcelas ativas neste parcelamento para aplicar o rateio.',
                    400,
                );
            }

            const splitsToCreate: Prisma.TransactionSplitCreateManyInput[] = [];
            const createdIds: string[] = [];
            let totalSplitAmountCents = 0;

            for (const installment of group.transactions) {
                let computedAmountCents: number;

                if (mode === 'FULL') {
                    computedAmountCents = installment.amountCents;
                } else if (mode === 'FIXED_AMOUNT') {
                    computedAmountCents = amountCents!;
                } else {
                    computedAmountCents = Math.round(
                        (installment.amountCents * percentage!) / 100,
                    );
                }

                if (computedAmountCents < 1) {
                    throw new AppError(
                        `O percentual informado resultou em menos de 1 centavo na parcela ${installment.installmentNumber}/${installment.totalInstallments}.`,
                        400,
                    );
                }

                const existingSplitsTotal = installment.splits.reduce(
                    (acc, item) => acc + item.amountCents,
                    0,
                );

                if (existingSplitsTotal + computedAmountCents > installment.amountCents) {
                    const availableCents = Math.max(
                        0,
                        installment.amountCents - existingSplitsTotal,
                    );
                    throw new AppError(
                        `A parcela ${installment.installmentNumber}/${installment.totalInstallments} possui apenas ${availableCents} centavos disponíveis para rateio.`,
                        400,
                    );
                }

                const id = randomUUID();
                createdIds.push(id);
                totalSplitAmountCents += computedAmountCents;

                splitsToCreate.push({
                    id,
                    transactionId: installment.id,
                    personName,
                    amountCents: computedAmountCents,
                    isReimbursable,
                    reimbursementStatus: 'PENDING',
                    receivedAt: null,
                });
            }

            await tx.transactionSplit.createMany({
                data: splitsToCreate,
            });

            const createdSplits = await tx.transactionSplit.findMany({
                where: { id: { in: createdIds } },
                select: splitSelect,
                orderBy: [
                    { transaction: { installmentNumber: 'asc' } },
                    { createdAt: 'asc' },
                ],
            });

            return {
                createdCount: createdSplits.length,
                totalSplitAmountCents,
                splits: createdSplits.map(formatSplit),
            };
        },
        { maxWait: 10000, timeout: 15000 },
    );
}

export async function updateSplitService(
    userId: string,
    splitId: string,
    body: UpdateSplitBody,
) {
    const { personName, amountCents, isReimbursable } = body;

    const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.transactionSplit.findFirst({
            where: {
                id: splitId,
                transaction: { userId },
            },
            include: {
                transaction: {
                    select: {
                        id: true,
                        status: true,
                        amountCents: true,
                        splits: {
                            select: { id: true, amountCents: true },
                        },
                    },
                },
            },
        });

        if (!existing) {
            throw new AppError('Rateio não encontrado.', 404);
        }

        if (existing.transaction.status === 'CANCELLED') {
            throw new AppError(
                'Não é possível editar um rateio de lançamento cancelado.',
                400,
            );
        }

        if (amountCents !== undefined) {
            const otherSplitsTotal = existing.transaction.splits
                .filter((item) => item.id !== splitId)
                .reduce((acc, item) => acc + item.amountCents, 0);

            if (otherSplitsTotal + amountCents > existing.transaction.amountCents) {
                const availableCents = Math.max(
                    0,
                    existing.transaction.amountCents - otherSplitsTotal,
                );
                throw new AppError(
                    `O novo valor do rateio ultrapassa o limite da despesa. Máximo permitido para este rateio: ${availableCents} centavos.`,
                    400,
                );
            }
        }

        const turningNonReimbursable = isReimbursable === false;

        return tx.transactionSplit.update({
            where: { id: splitId },
            data: {
                ...(personName !== undefined && { personName }),
                ...(amountCents !== undefined && { amountCents }),
                ...(isReimbursable !== undefined && { isReimbursable }),
                ...(turningNonReimbursable && {
                    reimbursementStatus: 'PENDING',
                    receivedAt: null,
                }),
            },
            select: splitSelect,
        });
    });

    return formatSplit(updated);
}

export async function updateSplitStatusService(
    userId: string,
    splitId: string,
    body: UpdateSplitStatusBody,
) {
    const { reimbursementStatus, receivedAt } = body;

    const existing = await prisma.transactionSplit.findFirst({
        where: {
            id: splitId,
            transaction: { userId },
        },
        select: {
            id: true,
            isReimbursable: true,
            receivedAt: true,
        },
    });

    if (!existing) {
        throw new AppError('Rateio não encontrado.', 404);
    }

    if (!existing.isReimbursable && reimbursementStatus === 'RECEIVED') {
        throw new AppError(
            'Este rateio não está marcado como reembolsável (isReimbursable=false).',
            400,
        );
    }

    const nextReceivedAt =
        reimbursementStatus === 'RECEIVED'
            ? receivedAt !== undefined
                ? parseReceivedAt(receivedAt)
                : (existing.receivedAt ?? new Date())
            : null;

    const updated = await prisma.transactionSplit.update({
        where: { id: splitId },
        data: {
            reimbursementStatus,
            receivedAt: nextReceivedAt,
        },
        select: splitSelect,
    });

    return formatSplit(updated);
}

export async function deleteSplitService(userId: string, splitId: string) {
    const existing = await prisma.transactionSplit.findFirst({
        where: {
            id: splitId,
            transaction: { userId },
        },
        select: { id: true },
    });

    if (!existing) {
        throw new AppError('Rateio não encontrado.', 404);
    }

    await prisma.transactionSplit.delete({
        where: { id: splitId },
    });
}