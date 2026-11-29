import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    CreateTransactionBody,
    DeleteInstallmentGroupQuery,
    ListTransactionsQuery,
    UpdateInstallmentGroupBody,
    UpdateTransactionBody,
    UpdateTransactionStatusBody,
} from '../middlewares/transactionValidation.js';
import {
    addMonthsClamped,
    formatDateOnly,
    parseDateOnly,
    resolveInvoicesForInstallments,
} from './InvoiceService.js';

const transactionSelect = {
    id: true,
    description: true,
    type: true,
    costNature: true,
    amountCents: true,
    installmentNumber: true,
    totalInstallments: true,
    transactionDate: true,
    dueDate: true,
    paidAt: true,
    status: true,
    notes: true,
    accountId: true,
    categoryId: true,
    subcategoryId: true,
    merchantId: true,
    invoiceId: true,
    installmentGroupId: true,
    createdAt: true,
    updatedAt: true,
    account: {
        select: {
            id: true,
            name: true,
            type: true,
        },
    },
    category: {
        select: {
            id: true,
            name: true,
            type: true,
            color: true,
            icon: true,
        },
    },
    subcategory: {
        select: {
            id: true,
            name: true,
        },
    },
    merchant: {
        select: {
            id: true,
            name: true,
        },
    },
    invoice: {
        select: {
            id: true,
            referenceYear: true,
            referenceMonth: true,
            closingDate: true,
            dueDate: true,
            status: true,
        },
    },
} as const;

type TransactionWithRelations = Prisma.TransactionGetPayload<{
    select: typeof transactionSelect;
}>;

// ==================== HELPERS DE FORMATAÇÃO E CENTAVOS ====================

/**
 * Divide o valor total em centavos entre N parcelas, alocando o resto
 * na 1ª parcela para manter soma exata sem erros de ponto flutuante.
 */
export function splitAmountCents(
    totalAmountCents: number,
    totalInstallments: number,
): number[] {
    const baseAmount = Math.floor(totalAmountCents / totalInstallments);
    const remainder = totalAmountCents % totalInstallments;

    return Array.from({ length: totalInstallments }, (_, index) =>
        index === 0 ? baseAmount + remainder : baseAmount,
    );
}

function parsePaidAt(value?: string | null): Date {
    if (!value) {
        return new Date();
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return new Date(`${value}T12:00:00.000Z`);
    }

    return new Date(value);
}

function formatTransaction(transaction: TransactionWithRelations) {
    return {
        ...transaction,
        transactionDate: formatDateOnly(transaction.transactionDate),
        dueDate: formatDateOnly(transaction.dueDate),
        paidAt: transaction.paidAt ? transaction.paidAt.toISOString() : null,
        createdAt: transaction.createdAt.toISOString(),
        updatedAt: transaction.updatedAt.toISOString(),
        invoice: transaction.invoice
            ? {
                ...transaction.invoice,
                closingDate: formatDateOnly(transaction.invoice.closingDate),
                dueDate: formatDateOnly(transaction.invoice.dueDate),
            }
            : null,
    };
}

function formatInstallmentGroup(group: {
    id: string;
    description: string;
    totalAmountCents: number;
    totalInstallments: number;
    purchaseDate: Date;
    createdAt: Date;
}) {
    return {
        id: group.id,
        description: group.description,
        totalAmountCents: group.totalAmountCents,
        totalInstallments: group.totalInstallments,
        purchaseDate: formatDateOnly(group.purchaseDate),
        createdAt: group.createdAt.toISOString(),
    };
}

// ==================== VALIDAÇÕES DE INTEGRIDADE ====================

async function validateAndGetAccount(
    userId: string,
    accountId: string,
    transactionType: 'INCOME' | 'EXPENSE',
) {
    const account = await prisma.account.findFirst({
        where: { id: accountId, userId },
        select: {
            id: true,
            type: true,
            closingDay: true,
            dueDay: true,
            isArchived: true,
        },
    });

    if (!account) {
        throw new AppError('Conta não encontrada.', 404);
    }

    if (account.isArchived) {
        throw new AppError(
            'Não é possível utilizar uma conta arquivada neste lançamento.',
            400,
        );
    }

    if (transactionType === 'INCOME' && account.type === 'CREDIT_CARD') {
        throw new AppError(
            'Receitas não podem ser lançadas em uma conta do tipo cartão de crédito.',
            400,
        );
    }

    return account;
}

async function validateCategory(
    userId: string,
    categoryId: string,
    transactionType: 'INCOME' | 'EXPENSE',
) {
    const category = await prisma.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true, isArchived: true },
    });

    if (!category) {
        throw new AppError('Categoria não encontrada.', 404);
    }

    if (category.isArchived) {
        throw new AppError(
            'Não é possível utilizar uma categoria arquivada neste lançamento.',
            400,
        );
    }

    if (category.type !== transactionType) {
        throw new AppError(
            `A categoria selecionada é do tipo ${category.type} e não corresponde ao lançamento do tipo ${transactionType}.`,
            400,
        );
    }
}

async function validateSubcategory(
    userId: string,
    subcategoryId: string,
    expectedCategoryId: string,
) {
    const subcategory = await prisma.subcategory.findFirst({
        where: { id: subcategoryId, userId },
        select: { id: true, categoryId: true, isArchived: true },
    });

    if (!subcategory) {
        throw new AppError('Subcategoria não encontrada.', 404);
    }

    if (subcategory.isArchived) {
        throw new AppError(
            'Não é possível utilizar uma subcategoria arquivada neste lançamento.',
            400,
        );
    }

    if (subcategory.categoryId !== expectedCategoryId) {
        throw new AppError(
            'A subcategoria informada não pertence à categoria selecionada.',
            400,
        );
    }
}

async function validateMerchant(userId: string, merchantId: string) {
    const merchant = await prisma.merchant.findFirst({
        where: { id: merchantId, userId },
        select: { id: true, isArchived: true },
    });

    if (!merchant) {
        throw new AppError('Estabelecimento não encontrado.', 404);
    }

    if (merchant.isArchived) {
        throw new AppError(
            'Não é possível utilizar um estabelecimento arquivado neste lançamento.',
            400,
        );
    }
}

// ==================== OPERAÇÕES DE TRANSAÇÕES ====================

export async function listTransactionsService(
    userId: string,
    query: ListTransactionsQuery,
) {
    const {
        month,
        startDate,
        endDate,
        type,
        status,
        costNature,
        accountId,
        categoryId,
        subcategoryId,
        merchantId,
        invoiceId,
        installmentGroupId,
        search,
        page,
        pageSize,
    } = query;

    const dueDateFilter: Prisma.DateTimeFilter = {};

    if (month) {
        const [year, monthNumber] = month.split('-').map(Number);
        dueDateFilter.gte = new Date(Date.UTC(year, monthNumber - 1, 1));
        dueDateFilter.lt = new Date(Date.UTC(year, monthNumber, 1));
    } else {
        if (startDate) {
            dueDateFilter.gte = parseDateOnly(startDate);
        }
        if (endDate) {
            dueDateFilter.lte = parseDateOnly(endDate);
        }
    }

    const where: Prisma.TransactionWhereInput = {
        userId,
        ...(Object.keys(dueDateFilter).length > 0 && { dueDate: dueDateFilter }),
        ...(type && { type }),
        ...(status && { status }),
        ...(costNature && { costNature }),
        ...(accountId && { accountId }),
        ...(categoryId && { categoryId }),
        ...(subcategoryId && { subcategoryId }),
        ...(merchantId && { merchantId }),
        ...(invoiceId && { invoiceId }),
        ...(installmentGroupId && { installmentGroupId }),
        ...(search && {
            OR: [
                { description: { contains: search, mode: 'insensitive' } },
                { notes: { contains: search, mode: 'insensitive' } },
            ],
        }),
    };

    const summaryWhere: Prisma.TransactionWhereInput = {
        ...where,
        ...(status ? {} : { status: { not: 'CANCELLED' } }),
    };

    const [transactions, total, groupedTotals] = await Promise.all([
        prisma.transaction.findMany({
            where,
            select: transactionSelect,
            orderBy: [
                { dueDate: 'desc' },
                { transactionDate: 'desc' },
                { createdAt: 'desc' },
            ],
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.transaction.count({ where }),
        prisma.transaction.groupBy({
            by: ['type'],
            where: summaryWhere,
            _sum: { amountCents: true },
        }),
    ]);

    let totalIncomeCents = 0;
    let totalExpenseCents = 0;

    for (const item of groupedTotals) {
        const sum = item._sum.amountCents ?? 0;
        if (item.type === 'INCOME') {
            totalIncomeCents += sum;
        } else if (item.type === 'EXPENSE') {
            totalExpenseCents += sum;
        }
    }

    return {
        transactions: transactions.map(formatTransaction),
        pagination: {
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
        },
        summary: {
            totalIncomeCents,
            totalExpenseCents,
            balanceCents: totalIncomeCents - totalExpenseCents,
        },
    };
}

export async function getTransactionByIdService(userId: string, id: string) {
    const transaction = await prisma.transaction.findFirst({
        where: { id, userId },
        select: transactionSelect,
    });

    if (!transaction) {
        throw new AppError('Lançamento não encontrado.', 404);
    }

    return formatTransaction(transaction);
}

/**
 * Cria lançamento único ou parcelamento automático (X/Y) de forma atômica.
 * Para contas CREDIT_CARD, resolve/cria automaticamente a(s) fatura(s) pelo closingDay.
 */
export async function createTransactionService(
    userId: string,
    body: CreateTransactionBody,
) {
    const {
        accountId,
        categoryId,
        subcategoryId,
        merchantId,
        description,
        type,
        costNature,
        amountCents,
        totalInstallments,
        transactionDate,
        dueDate,
        status,
        paidAt,
        notes,
    } = body;

    const account = await validateAndGetAccount(userId, accountId, type);
    await validateCategory(userId, categoryId, type);

    if (subcategoryId) {
        await validateSubcategory(userId, subcategoryId, categoryId);
    }

    if (merchantId) {
        await validateMerchant(userId, merchantId);
    }

    const isCreditCard = account.type === 'CREDIT_CARD';
    const isInstallment = totalInstallments > 1;
    const parsedTransactionDate = parseDateOnly(transactionDate);
    const parsedBaseDueDate = dueDate
        ? parseDateOnly(dueDate)
        : parsedTransactionDate;

    if (isCreditCard && status === 'PAID') {
        throw new AppError(
            'Compras no cartão de crédito devem ser criadas como PENDING e quitadas no pagamento da fatura.',
            400,
        );
    }

    return prisma.$transaction(
        async (tx) => {
            const resolvedInvoices = isCreditCard
                ? await resolveInvoicesForInstallments(
                    tx,
                    userId,
                    account,
                    parsedTransactionDate,
                    totalInstallments,
                )
                : null;

            // 1. Lançamento simples (1x)
            if (!isInstallment) {
                const targetInvoice = resolvedInvoices?.[0] ?? null;

                const created = await tx.transaction.create({
                    data: {
                        userId,
                        accountId,
                        invoiceId: targetInvoice?.id ?? null,
                        categoryId,
                        subcategoryId: subcategoryId ?? null,
                        merchantId: merchantId ?? null,
                        description,
                        type,
                        costNature: type === 'EXPENSE' ? (costNature ?? null) : null,
                        amountCents,
                        installmentNumber: null,
                        totalInstallments: null,
                        transactionDate: parsedTransactionDate,
                        dueDate: targetInvoice ? targetInvoice.dueDate : parsedBaseDueDate,
                        status,
                        paidAt: status === 'PAID' ? parsePaidAt(paidAt) : null,
                        notes: notes ?? null,
                    },
                    select: transactionSelect,
                });

                return {
                    installmentGroup: null,
                    transactions: [formatTransaction(created)],
                };
            }

            // 2. Motor de parcelamento automático (X/Y)
            const installmentAmounts = splitAmountCents(
                amountCents,
                totalInstallments,
            );

            const group = await tx.installmentGroup.create({
                data: {
                    userId,
                    description,
                    totalAmountCents: amountCents,
                    totalInstallments,
                    purchaseDate: parsedTransactionDate,
                },
            });

            const transactionsData: Prisma.TransactionCreateManyInput[] =
                installmentAmounts.map((installmentAmountCents, index) => {
                    const targetInvoice = resolvedInvoices?.[index] ?? null;
                    const installmentDueDate = targetInvoice
                        ? targetInvoice.dueDate
                        : addMonthsClamped(parsedBaseDueDate, index);

                    return {
                        userId,
                        accountId,
                        invoiceId: targetInvoice?.id ?? null,
                        categoryId,
                        subcategoryId: subcategoryId ?? null,
                        merchantId: merchantId ?? null,
                        installmentGroupId: group.id,
                        description,
                        type: 'EXPENSE',
                        costNature: costNature ?? null,
                        amountCents: installmentAmountCents,
                        installmentNumber: index + 1,
                        totalInstallments,
                        transactionDate: parsedTransactionDate,
                        dueDate: installmentDueDate,
                        status: 'PENDING',
                        paidAt: null,
                        notes: notes ?? null,
                    };
                });

            await tx.transaction.createMany({
                data: transactionsData,
            });

            const createdTransactions = await tx.transaction.findMany({
                where: {
                    userId,
                    installmentGroupId: group.id,
                },
                select: transactionSelect,
                orderBy: { installmentNumber: 'asc' },
            });

            return {
                installmentGroup: formatInstallmentGroup(group),
                transactions: createdTransactions.map(formatTransaction),
            };
        },
        { maxWait: 10000, timeout: 15000 },
    );
}

export async function updateTransactionService(
    userId: string,
    id: string,
    body: UpdateTransactionBody,
) {
    const {
        accountId,
        categoryId,
        subcategoryId,
        merchantId,
        description,
        costNature,
        amountCents,
        transactionDate,
        dueDate,
        notes,
    } = body;

    const existing = await prisma.transaction.findFirst({
        where: { id, userId },
        include: {
            account: {
                select: { id: true, type: true, closingDay: true, dueDay: true }
            },
            splits: {
                select: { amountCents: true }
            },
        },
    });

    if (!existing) {
        throw new AppError('Lançamento não encontrado.', 404);
    }

    if (existing.type !== 'INCOME' && existing.type !== 'EXPENSE') {
        throw new AppError(
            'Apenas lançamentos de receita ou despesa podem ser editados por esta rota.',
            400,
        );
    }

    if (existing.status === 'CANCELLED') {
        throw new AppError(
            'Não é possível editar um lançamento cancelado. Reative o status antes de alterar.',
            400,
        );
    }

    if (existing.installmentGroupId) {
        if (
            accountId !== undefined ||
            amountCents !== undefined ||
            transactionDate !== undefined ||
            dueDate !== undefined
        ) {
            throw new AppError(
                'Para alterar valor ou dados estruturais de um parcelamento, utilize PATCH /installment-groups/:id.',
                400,
            );
        }
    }

    const transactionType = existing.type;

    if (costNature !== undefined) {
        if (transactionType === 'INCOME' && costNature !== null) {
            throw new AppError(
                'Receitas não devem possuir natureza de custo (costNature).',
                400,
            );
        }

        if (transactionType === 'EXPENSE' && costNature === null) {
            throw new AppError('Despesas exigem uma natureza de custo válida.', 400);
        }
    }

    let effectiveAccount = existing.account;

    if (accountId !== undefined && accountId !== existing.accountId) {
        effectiveAccount = await validateAndGetAccount(
            userId,
            accountId,
            transactionType,
        );
    }

    const effectiveCategoryId = categoryId ?? existing.categoryId;

    if (categoryId !== undefined && categoryId !== existing.categoryId) {
        await validateCategory(userId, categoryId, transactionType);
    }

    const effectiveSubcategoryId =
        subcategoryId !== undefined ? subcategoryId : existing.subcategoryId;

    if (effectiveSubcategoryId !== null) {
        if (!effectiveCategoryId) {
            throw new AppError(
                'Não é possível vincular subcategoria sem uma categoria.',
                400,
            );
        }

        const subcategoryChanged =
            subcategoryId !== undefined && subcategoryId !== existing.subcategoryId;
        const categoryChanged =
            categoryId !== undefined && categoryId !== existing.categoryId;

        if (subcategoryChanged) {
            await validateSubcategory(
                userId,
                effectiveSubcategoryId,
                effectiveCategoryId,
            );
        } else if (categoryChanged) {
            const currentSubcategory = await prisma.subcategory.findFirst({
                where: { id: effectiveSubcategoryId, userId },
                select: { categoryId: true },
            });

            if (
                !currentSubcategory ||
                currentSubcategory.categoryId !== effectiveCategoryId
            ) {
                throw new AppError(
                    'A subcategoria atual não pertence à nova categoria selecionada. Envie uma subcategoria compatível ou null.',
                    400,
                );
            }
        }
    }

    if (amountCents !== undefined) {
        const existingSplitsTotal = existing.splits.reduce(
            (acc, split) => acc + split.amountCents,
            0,
        );

        if (amountCents < existingSplitsTotal) {
            throw new AppError(
                `O novo valor da despesa (${amountCents} centavos) não pode ser menor que a soma dos rateios já vinculados (${existingSplitsTotal} centavos).`,
                400,
            );
        }
    }

    if (
        merchantId !== undefined &&
        merchantId !== null &&
        merchantId !== existing.merchantId
    ) {
        await validateMerchant(userId, merchantId);
    }

    const nextTransactionDate =
        transactionDate !== undefined
            ? parseDateOnly(transactionDate)
            : existing.transactionDate;

    const accountOrDateChanged =
        (accountId !== undefined && accountId !== existing.accountId) ||
        transactionDate !== undefined;

    const updated = await prisma.$transaction(async (tx) => {
        let nextInvoiceId = existing.invoiceId;
        let nextDueDate =
            dueDate !== undefined ? parseDateOnly(dueDate) : existing.dueDate;

        // Recalcula fatura se for lançamento simples em cartão e conta/data mudou
        if (!existing.installmentGroupId && accountOrDateChanged) {
            if (effectiveAccount.type === 'CREDIT_CARD') {
                const [resolvedInvoice] = await resolveInvoicesForInstallments(
                    tx,
                    userId,
                    effectiveAccount,
                    nextTransactionDate,
                    1,
                );
                nextInvoiceId = resolvedInvoice.id;
                nextDueDate = resolvedInvoice.dueDate;
            } else {
                nextInvoiceId = null;
            }
        }

        return tx.transaction.update({
            where: { id },
            data: {
                ...(accountId !== undefined && { accountId }),
                ...(categoryId !== undefined && { categoryId }),
                ...(subcategoryId !== undefined && { subcategoryId }),
                ...(merchantId !== undefined && { merchantId }),
                ...(description !== undefined && { description }),
                ...(costNature !== undefined && { costNature }),
                ...(amountCents !== undefined && { amountCents }),
                ...(transactionDate !== undefined && {
                    transactionDate: nextTransactionDate,
                }),
                ...(notes !== undefined && { notes }),
                invoiceId: nextInvoiceId,
                dueDate: nextDueDate,
            },
            select: transactionSelect,
        });
    });

    return formatTransaction(updated);
}

export async function updateTransactionStatusService(
    userId: string,
    id: string,
    body: UpdateTransactionStatusBody,
) {
    const { status, paidAt } = body;

    const existing = await prisma.transaction.findFirst({
        where: { id, userId },
    });

    if (!existing) {
        throw new AppError('Lançamento não encontrado.', 404);
    }

    if (existing.type === 'INVOICE_PAYMENT') {
        throw new AppError(
            'Pagamentos de fatura devem ser gerenciados pelas rotas de /invoices.',
            400,
        );
    }

    const nextPaidAt =
        status === 'PAID'
            ? paidAt !== undefined
                ? parsePaidAt(paidAt)
                : (existing.paidAt ?? new Date())
            : null;

    const transaction = await prisma.transaction.update({
        where: { id },
        data: {
            status,
            paidAt: nextPaidAt,
        },
        select: transactionSelect,
    });

    return formatTransaction(transaction);
}

export async function deleteTransactionService(userId: string, id: string) {
    const existing = await prisma.transaction.findFirst({
        where: { id, userId },
    });

    if (!existing) {
        throw new AppError('Lançamento não encontrado.', 404);
    }

    if (existing.type === 'INVOICE_PAYMENT') {
        throw new AppError(
            'Pagamentos de fatura não podem ser removidos diretamente. Utilize DELETE /invoices/:id/payments/:paymentId para estornar.',
            400,
        );
    }

    if (existing.installmentGroupId) {
        throw new AppError(
            'Este lançamento pertence a um parcelamento. Utilize DELETE /installment-groups/:id para remover o parcelamento ou cancelar parcelas pendentes.',
            400,
        );
    }

    await prisma.transaction.delete({
        where: { id },
    });
}

// ==================== OPERAÇÕES DE INSTALLMENT GROUP ====================

export async function getInstallmentGroupByIdService(
    userId: string,
    groupId: string,
) {
    const group = await prisma.installmentGroup.findFirst({
        where: { id: groupId, userId },
        include: {
            transactions: {
                select: transactionSelect,
                orderBy: { installmentNumber: 'asc' },
            },
        },
    });

    if (!group) {
        throw new AppError('Grupo de parcelamento não encontrado.', 404);
    }

    const paidCount = group.transactions.filter((t) => t.status === 'PAID').length;
    const pendingCount = group.transactions.filter(
        (t) => t.status === 'PENDING' || t.status === 'OVERDUE',
    ).length;

    return {
        installmentGroup: {
            ...formatInstallmentGroup(group),
            paidCount,
            pendingCount,
        },
        transactions: group.transactions.map(formatTransaction),
    };
}

/**
 * Edita apenas parcelas PENDING do parcelamento, preservando o histórico já PAID.
 */
export async function updateInstallmentGroupService(
    userId: string,
    groupId: string,
    body: UpdateInstallmentGroupBody,
) {
    const {
        description,
        categoryId,
        subcategoryId,
        merchantId,
        costNature,
        pendingInstallmentAmountCents,
        notes,
    } = body;

    const group = await prisma.installmentGroup.findFirst({
        where: { id: groupId, userId },
        include: {
            transactions: {
                select: {
                    id: true,
                    status: true,
                    amountCents: true,
                    categoryId: true,
                    subcategoryId: true,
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

    const pendingTransactions = group.transactions.filter(
        (t) => t.status === 'PENDING',
    );

    if (pendingTransactions.length === 0) {
        throw new AppError(
            'Não existem parcelas pendentes neste parcelamento para atualizar.',
            400,
        );
    }

    const referenceCategoryId = categoryId ?? pendingTransactions[0].categoryId;

    if (categoryId !== undefined) {
        await validateCategory(userId, categoryId, 'EXPENSE');
    }

    if (subcategoryId !== undefined && subcategoryId !== null) {
        if (!referenceCategoryId) {
            throw new AppError(
                'Não é possível vincular subcategoria sem uma categoria.',
                400,
            );
        }
        await validateSubcategory(userId, subcategoryId, referenceCategoryId);
    } else if (categoryId !== undefined && subcategoryId === undefined) {
        // Garante que subcategorias existentes nas parcelas pendentes sejam compatíveis
        const distinctSubcategoryIds = [
            ...new Set(
                pendingTransactions
                    .map((t) => t.subcategoryId)
                    .filter((value): value is string => value !== null),
            ),
        ];

        if (distinctSubcategoryIds.length > 0) {
            const mismatched = await prisma.subcategory.findFirst({
                where: {
                    id: { in: distinctSubcategoryIds },
                    userId,
                    categoryId: { not: categoryId },
                },
            });

            if (mismatched) {
                throw new AppError(
                    'As parcelas pendentes possuem subcategoria incompatível com a nova categoria. Informe também subcategoryId ou null.',
                    400,
                );
            }
        }
    }

    if (pendingInstallmentAmountCents !== undefined) {
        for (const pendingTx of pendingTransactions) {
            const splitsTotal = pendingTx.splits.reduce(
                (acc, split) => acc + split.amountCents,
                0,
            );

            if (pendingInstallmentAmountCents < splitsTotal) {
                throw new AppError(
                    `O novo valor da parcela (${pendingInstallmentAmountCents} centavos) é menor que os rateios já vinculados (${splitsTotal} centavos). Ajuste os rateios primeiro.`,
                    400,
                );
            }
        }
    }

    if (merchantId !== undefined && merchantId !== null) {
        await validateMerchant(userId, merchantId);
    }

    const preservedAmountCents = group.transactions
        .filter((t) => t.status !== 'PENDING')
        .reduce((acc, t) => acc + t.amountCents, 0);

    const nextTotalAmountCents =
        pendingInstallmentAmountCents !== undefined
            ? preservedAmountCents +
            pendingInstallmentAmountCents * pendingTransactions.length
            : group.totalAmountCents;

    await prisma.$transaction(async (tx) => {
        await tx.transaction.updateMany({
            where: {
                userId,
                installmentGroupId: groupId,
                status: 'PENDING',
            },
            data: {
                ...(description !== undefined && { description }),
                ...(categoryId !== undefined && { categoryId }),
                ...(subcategoryId !== undefined && { subcategoryId }),
                ...(merchantId !== undefined && { merchantId }),
                ...(costNature !== undefined && { costNature }),
                ...(pendingInstallmentAmountCents !== undefined && {
                    amountCents: pendingInstallmentAmountCents,
                }),
                ...(notes !== undefined && { notes }),
            },
        });

        if (
            description !== undefined ||
            nextTotalAmountCents !== group.totalAmountCents
        ) {
            await tx.installmentGroup.update({
                where: { id: groupId },
                data: {
                    ...(description !== undefined && { description }),
                    totalAmountCents: nextTotalAmountCents,
                },
            });
        }
    });

    return getInstallmentGroupByIdService(userId, groupId);
}

/**
 * Remove um parcelamento inteiro (scope=all, se nenhuma parcela foi paga)
 * ou apenas as parcelas PENDING futuras (scope=pending, preservando histórico pago).
 */
export async function deleteInstallmentGroupService(
    userId: string,
    groupId: string,
    query: DeleteInstallmentGroupQuery,
) {
    const { scope } = query;

    const group = await prisma.installmentGroup.findFirst({
        where: { id: groupId, userId },
        include: {
            transactions: {
                select: { id: true, status: true, amountCents: true },
            },
        },
    });

    if (!group) {
        throw new AppError('Grupo de parcelamento não encontrado.', 404);
    }

    const paidTransactions = group.transactions.filter(
        (t) => t.status === 'PAID',
    );
    const pendingTransactions = group.transactions.filter(
        (t) => t.status === 'PENDING' || t.status === 'OVERDUE',
    );

    if (scope === 'all' && paidTransactions.length > 0) {
        throw new AppError(
            'Não é possível excluir todo o parcelamento porque já existem parcelas pagas. Use scope=pending para remover apenas as pendentes.',
            400,
        );
    }

    // Se não há parcelas pagas, remove o grupo e todas as transações atomicamente
    if (paidTransactions.length === 0) {
        await prisma.$transaction(async (tx) => {
            await tx.transaction.deleteMany({
                where: { userId, installmentGroupId: groupId },
            });
            await tx.installmentGroup.delete({
                where: { id: groupId },
            });
        });

        return {
            message: 'Parcelamento removido por completo com sucesso.',
            deletedCount: group.transactions.length,
            preservedPaidCount: 0,
        };
    }

    if (pendingTransactions.length === 0) {
        throw new AppError(
            'Não existem parcelas pendentes para remover neste parcelamento.',
            400,
        );
    }

    const preservedTotalAmountCents = paidTransactions.reduce(
        (acc, t) => acc + t.amountCents,
        0,
    );

    await prisma.$transaction(async (tx) => {
        await tx.transaction.deleteMany({
            where: {
                userId,
                installmentGroupId: groupId,
                status: { in: ['PENDING', 'OVERDUE'] },
            },
        });

        await tx.installmentGroup.update({
            where: { id: groupId },
            data: {
                totalAmountCents: preservedTotalAmountCents,
                totalInstallments: paidTransactions.length,
            },
        });
    });

    return {
        message:
            'Parcelas pendentes removidas com sucesso. O histórico de parcelas pagas foi preservado.',
        deletedCount: pendingTransactions.length,
        preservedPaidCount: paidTransactions.length,
    };
}