import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    ListInvoicesQuery,
    PayInvoiceBody,
    UpdateInvoiceStatusBody,
} from '../middlewares/invoiceValidation.js';

export type DbClient = typeof prisma | Prisma.TransactionClient;

export type CreditCardAccountConfig = {
    id: string;
    closingDay: number | null;
    dueDay: number | null;
};

export type ComputedInvoiceCycle = {
    referenceYear: number;
    referenceMonth: number;
    closingDate: Date;
    dueDate: Date;
};

export type ResolvedInvoice = {
    id: string;
    referenceYear: number;
    referenceMonth: number;
    closingDate: Date;
    dueDate: Date;
    status: 'OPEN' | 'CLOSED' | 'PAID';
};

// ==================== HELPERS DE CALENDÁRIO (UTC PURO) ====================

export function parseDateOnly(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
}

export function formatDateOnly(date: Date): string {
    return date.toISOString().slice(0, 10);
}

export function getDaysInMonth(year: number, month: number): number {
    // month: 1 a 12 -> dia 0 do mês seguinte retorna o último dia do mês atual
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addMonthsToYearMonth(
    year: number,
    month: number,
    offset: number,
): { year: number; month: number; } {
    const totalMonths = year * 12 + (month - 1) + offset;
    return {
        year: Math.floor(totalMonths / 12),
        month: (totalMonths % 12) + 1,
    };
}

export function buildClampedUtcDate(
    year: number,
    month: number,
    day: number,
): Date {
    const clampedDay = Math.min(day, getDaysInMonth(year, month));
    return new Date(Date.UTC(year, month - 1, clampedDay));
}

/**
 * Avança N meses a partir de uma data base preservando o dia original sempre que possível
 * (ex.: 2026-01-31 + 1 mês = 2026-02-28; + 2 meses = 2026-03-31).
 */
export function addMonthsClamped(baseDate: Date, offset: number): Date {
    const baseYear = baseDate.getUTCFullYear();
    const baseMonth = baseDate.getUTCMonth() + 1;
    const baseDay = baseDate.getUTCDate();

    const target = addMonthsToYearMonth(baseYear, baseMonth, offset);
    return buildClampedUtcDate(target.year, target.month, baseDay);
}

// ==================== CÁLCULO E ALOCAÇÃO DE FATURAS ====================

export function calculateCreditCardCycle(
    purchaseDate: Date,
    closingDay: number,
    dueDay: number,
    installmentOffset = 0,
): ComputedInvoiceCycle {
    const purchaseYear = purchaseDate.getUTCFullYear();
    const purchaseMonth = purchaseDate.getUTCMonth() + 1;
    const purchaseDay = purchaseDate.getUTCDate();

    const effectiveClosingDayInPurchaseMonth = Math.min(
        closingDay,
        getDaysInMonth(purchaseYear, purchaseMonth),
    );

    // Compra feita após o dia de fechamento entra no ciclo do mês seguinte
    const initialClosingShift =
        purchaseDay > effectiveClosingDayInPurchaseMonth ? 1 : 0;

    const closingCycle = addMonthsToYearMonth(
        purchaseYear,
        purchaseMonth,
        initialClosingShift + installmentOffset,
    );
    const closingDate = buildClampedUtcDate(
        closingCycle.year,
        closingCycle.month,
        closingDay,
    );

    // Ex.: fecha dia 25 e vence dia 5 -> vence no mês seguinte ao fechamento
    // Ex.: fecha dia 10 e vence dia 20 -> vence no mesmo mês do fechamento
    const dueShift = dueDay <= closingDay ? 1 : 0;
    const dueCycle = addMonthsToYearMonth(
        closingCycle.year,
        closingCycle.month,
        dueShift,
    );
    const dueDate = buildClampedUtcDate(dueCycle.year, dueCycle.month, dueDay);

    return {
        referenceYear: dueCycle.year,
        referenceMonth: dueCycle.month,
        closingDate,
        dueDate,
    };
}

/**
 * Garante a existência das faturas necessárias dentro da transação (tx)
 * e retorna o array alinhado com cada parcela solicitada.
 */
export async function resolveInvoicesForInstallments(
    tx: DbClient,
    userId: string,
    account: CreditCardAccountConfig,
    purchaseDate: Date,
    totalInstallments: number,
): Promise<ResolvedInvoice[]> {
    if (!account.closingDay || !account.dueDay) {
        throw new AppError(
            'Este cartão de crédito não possui dia de fechamento e vencimento configurados.',
            400,
        );
    }

    const cycles: ComputedInvoiceCycle[] = Array.from(
        { length: totalInstallments },
        (_, index) =>
            calculateCreditCardCycle(
                purchaseDate,
                account.closingDay!,
                account.dueDay!,
                index,
            ),
    );

    // Cria em lote apenas as faturas que ainda não existem (idempotente pela constraint @@unique)
    await tx.creditCardInvoice.createMany({
        data: cycles.map((cycle) => ({
            userId,
            accountId: account.id,
            referenceYear: cycle.referenceYear,
            referenceMonth: cycle.referenceMonth,
            closingDate: cycle.closingDate,
            dueDate: cycle.dueDate,
            status: 'OPEN',
        })),
        skipDuplicates: true,
    });

    const invoices = await tx.creditCardInvoice.findMany({
        where: {
            userId,
            accountId: account.id,
            OR: cycles.map((cycle) => ({
                referenceYear: cycle.referenceYear,
                referenceMonth: cycle.referenceMonth,
            })),
        },
        select: {
            id: true,
            referenceYear: true,
            referenceMonth: true,
            closingDate: true,
            dueDate: true,
            status: true,
        },
    });

    const invoiceMap = new Map<string, ResolvedInvoice>();
    for (const invoice of invoices) {
        invoiceMap.set(`${invoice.referenceYear}-${invoice.referenceMonth}`, invoice);
    }

    return cycles.map((cycle) => {
        const key = `${cycle.referenceYear}-${cycle.referenceMonth}`;
        const resolved = invoiceMap.get(key);

        if (!resolved) {
            throw new AppError(
                `Falha ao localizar a fatura de referência ${String(cycle.referenceMonth).padStart(2, '0')}/${cycle.referenceYear}.`,
                500,
            );
        }

        if (resolved.status === 'PAID') {
            throw new AppError(
                `A fatura de ${String(cycle.referenceMonth).padStart(2, '0')}/${cycle.referenceYear} já está paga e não aceita novos lançamentos.`,
                400,
            );
        }

        return resolved;
    });
}

const invoiceAccountSelect = {
    id: true,
    name: true,
    closingDay: true,
    dueDay: true,
    creditLimitCents: true,
} as const;

const invoiceDetailSelect = {
    id: true,
    accountId: true,
    referenceYear: true,
    referenceMonth: true,
    closingDate: true,
    dueDate: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    account: {
        select: invoiceAccountSelect,
    },
    expenses: {
        select: {
            id: true,
            description: true,
            costNature: true,
            amountCents: true,
            installmentNumber: true,
            totalInstallments: true,
            installmentGroupId: true,
            transactionDate: true,
            dueDate: true,
            paidAt: true,
            status: true,
            notes: true,
            category: {
                select: {
                    id: true,
                    name: true,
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
            splits: {
                select: {
                    id: true,
                    personName: true,
                    amountCents: true,
                    isReimbursable: true,
                    reimbursementStatus: true,
                    receivedAt: true,
                },
                orderBy: { createdAt: 'asc' },
            },
        },
        orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }],
    },
    payments: {
        where: {
            type: 'INVOICE_PAYMENT',
            status: { not: 'CANCELLED' },
        },
        select: {
            id: true,
            description: true,
            amountCents: true,
            transactionDate: true,
            dueDate: true,
            paidAt: true,
            status: true,
            notes: true,
            account: {
                select: {
                    id: true,
                    name: true,
                    type: true,
                },
            },
        },
        orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }],
    },
} satisfies Prisma.CreditCardInvoiceSelect;

type InvoiceDetailPayload = Prisma.CreditCardInvoiceGetPayload<{
    select: typeof invoiceDetailSelect;
}>;

type InvoiceTotalsSource = {
    expenses: Array<{
        amountCents: number;
        status: string;
        splits: Array<{
            amountCents: number;
            isReimbursable: boolean;
        }>;
    }>;
    payments: Array<{
        amountCents: number;
        status: string;
    }>;
};

export function computeInvoiceSummary(source: InvoiceTotalsSource) {
    const activeExpenses = source.expenses.filter(
        (expense) => expense.status !== 'CANCELLED',
    );
    const settledPayments = source.payments.filter(
        (payment) => payment.status === 'PAID',
    );

    let grossTotalCents = 0;
    let reimbursableTotalCents = 0;

    for (const expense of activeExpenses) {
        grossTotalCents += expense.amountCents;

        const expenseReimbursable = expense.splits
            .filter((split) => split.isReimbursable)
            .reduce((acc, split) => acc + split.amountCents, 0);

        // Garante que o abatimento nunca ultrapasse o valor da própria despesa
        reimbursableTotalCents += Math.min(expense.amountCents, expenseReimbursable);
    }

    const paidAmountCents = settledPayments.reduce(
        (acc, payment) => acc + payment.amountCents,
        0,
    );

    return {
        grossTotalCents,
        reimbursableTotalCents,
        netTotalCents: Math.max(0, grossTotalCents - reimbursableTotalCents),
        paidAmountCents,
        remainingAmountCents: Math.max(0, grossTotalCents - paidAmountCents),
        expensesCount: activeExpenses.length,
        paymentsCount: settledPayments.length,
    };
}

function formatInvoiceListItem(
    invoice: Omit<InvoiceDetailPayload, 'expenses' | 'payments'> &
        InvoiceTotalsSource,
) {
    return {
        id: invoice.id,
        accountId: invoice.accountId,
        referenceYear: invoice.referenceYear,
        referenceMonth: invoice.referenceMonth,
        closingDate: formatDateOnly(invoice.closingDate),
        dueDate: formatDateOnly(invoice.dueDate),
        status: invoice.status,
        account: invoice.account,
        summary: computeInvoiceSummary(invoice),
        createdAt: invoice.createdAt.toISOString(),
        updatedAt: invoice.updatedAt.toISOString(),
    };
}

function formatPaymentItem(payment: InvoiceDetailPayload['payments'][number]) {
    return {
        id: payment.id,
        description: payment.description,
        amountCents: payment.amountCents,
        transactionDate: formatDateOnly(payment.transactionDate),
        dueDate: formatDateOnly(payment.dueDate),
        paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        status: payment.status,
        notes: payment.notes,
        account: payment.account,
    };
}

function formatInvoiceDetail(invoice: InvoiceDetailPayload) {
    return {
        ...formatInvoiceListItem(invoice),
        expenses: invoice.expenses.map((expense) => {
            const reimbursableAmountCents = Math.min(
                expense.amountCents,
                expense.splits
                    .filter((split) => split.isReimbursable)
                    .reduce((acc, split) => acc + split.amountCents, 0),
            );

            return {
                id: expense.id,
                description: expense.description,
                costNature: expense.costNature,
                amountCents: expense.amountCents,
                reimbursableAmountCents,
                netAmountCents: Math.max(
                    0,
                    expense.amountCents - reimbursableAmountCents,
                ),
                installmentNumber: expense.installmentNumber,
                totalInstallments: expense.totalInstallments,
                installmentGroupId: expense.installmentGroupId,
                transactionDate: formatDateOnly(expense.transactionDate),
                dueDate: formatDateOnly(expense.dueDate),
                paidAt: expense.paidAt ? expense.paidAt.toISOString() : null,
                status: expense.status,
                notes: expense.notes,
                category: expense.category,
                subcategory: expense.subcategory,
                merchant: expense.merchant,
                splits: expense.splits.map((split) => ({
                    id: split.id,
                    personName: split.personName,
                    amountCents: split.amountCents,
                    isReimbursable: split.isReimbursable,
                    reimbursementStatus: split.reimbursementStatus,
                    receivedAt: split.receivedAt ? split.receivedAt.toISOString() : null,
                })),
            };
        }),
        payments: invoice.payments.map(formatPaymentItem),
    };
}

function formatMonthReference(year: number, month: number): string {
    return `${String(month).padStart(2, '0')}/${year}`;
}

function getTodayDateOnlyUtc(): string {
    return formatDateOnly(new Date());
}

// ==================== OPERAÇÕES DE FATURAS ====================

export async function listInvoicesService(
    userId: string,
    query: ListInvoicesQuery,
) {
    const { accountId, year, month, status } = query;

    const invoices = await prisma.creditCardInvoice.findMany({
        where: {
            userId,
            ...(accountId && { accountId }),
            ...(year && { referenceYear: year }),
            ...(month && { referenceMonth: month }),
            ...(status && { status }),
        },
        select: {
            id: true,
            accountId: true,
            referenceYear: true,
            referenceMonth: true,
            closingDate: true,
            dueDate: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            account: {
                select: invoiceAccountSelect,
            },
            expenses: {
                where: { status: { not: 'CANCELLED' } },
                select: {
                    amountCents: true,
                    status: true,
                    splits: {
                        select: {
                            amountCents: true,
                            isReimbursable: true,
                        },
                    },
                },
            },
            payments: {
                where: {
                    type: 'INVOICE_PAYMENT',
                    status: 'PAID',
                },
                select: {
                    amountCents: true,
                    status: true,
                },
            },
        },
        orderBy: [
            { referenceYear: 'desc' },
            { referenceMonth: 'desc' },
            { dueDate: 'desc' },
        ],
    });

    const formattedInvoices = invoices.map(formatInvoiceListItem);

    const totals = formattedInvoices.reduce(
        (acc, item) => ({
            grossTotalCents: acc.grossTotalCents + item.summary.grossTotalCents,
            reimbursableTotalCents:
                acc.reimbursableTotalCents + item.summary.reimbursableTotalCents,
            netTotalCents: acc.netTotalCents + item.summary.netTotalCents,
            paidAmountCents: acc.paidAmountCents + item.summary.paidAmountCents,
            remainingAmountCents:
                acc.remainingAmountCents + item.summary.remainingAmountCents,
        }),
        {
            grossTotalCents: 0,
            reimbursableTotalCents: 0,
            netTotalCents: 0,
            paidAmountCents: 0,
            remainingAmountCents: 0,
        },
    );

    return {
        invoices: formattedInvoices,
        totals,
    };
}

export async function getInvoiceByIdService(userId: string, invoiceId: string) {
    const invoice = await prisma.creditCardInvoice.findFirst({
        where: { id: invoiceId, userId },
        select: invoiceDetailSelect,
    });

    if (!invoice) {
        throw new AppError('Fatura não encontrada.', 404);
    }

    return formatInvoiceDetail(invoice);
}

export async function updateInvoiceStatusService(
    userId: string,
    invoiceId: string,
    body: UpdateInvoiceStatusBody,
) {
    const existing = await prisma.creditCardInvoice.findFirst({
        where: { id: invoiceId, userId },
        select: { id: true, status: true },
    });

    if (!existing) {
        throw new AppError('Fatura não encontrada.', 404);
    }

    if (existing.status === 'PAID') {
        throw new AppError(
            'Faturas já quitadas não podem ter o status alterado manualmente. Estorne o pagamento se precisar reabrir.',
            400,
        );
    }

    const updated = await prisma.creditCardInvoice.update({
        where: { id: invoiceId },
        data: { status: body.status },
        select: {
            id: true,
            accountId: true,
            referenceYear: true,
            referenceMonth: true,
            closingDate: true,
            dueDate: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            account: { select: invoiceAccountSelect },
            expenses: {
                where: { status: { not: 'CANCELLED' } },
                select: {
                    amountCents: true,
                    status: true,
                    splits: {
                        select: {
                            amountCents: true,
                            isReimbursable: true,
                        },
                    },
                },
            },
            payments: {
                where: { type: 'INVOICE_PAYMENT', status: 'PAID' },
                select: { amountCents: true, status: true },
            },
        },
    });

    return formatInvoiceListItem(updated);
}

/**
 * Registra pagamento (integral ou parcial) de fatura via Transaction tipo INVOICE_PAYMENT.
 * Evita dupla contagem e quita atomicamente a fatura e suas despesas quando o saldo zera.
 */
export async function payInvoiceService(
    userId: string,
    invoiceId: string,
    body: PayInvoiceBody,
) {
    const { paymentAccountId, amountCents, paymentDate, notes } = body;

    const paymentAccount = await prisma.account.findFirst({
        where: { id: paymentAccountId, userId },
        select: { id: true, name: true, type: true, isArchived: true },
    });

    if (!paymentAccount) {
        throw new AppError('Conta pagadora não encontrada.', 404);
    }

    if (paymentAccount.isArchived) {
        throw new AppError(
            'Não é possível pagar a fatura utilizando uma conta arquivada.',
            400,
        );
    }

    if (paymentAccount.type === 'CREDIT_CARD') {
        throw new AppError(
            'A fatura não pode ser paga diretamente com outra conta do tipo cartão de crédito. Selecione Conta Corrente, Dinheiro ou Poupança.',
            400,
        );
    }

    const effectivePaymentDateStr = paymentDate ?? getTodayDateOnlyUtc();
    const parsedPaymentDate = parseDateOnly(effectivePaymentDateStr);
    const parsedPaidAt = new Date(`${effectivePaymentDateStr}T12:00:00.000Z`);

    const result = await prisma.$transaction(async (tx) => {
        const invoice = await tx.creditCardInvoice.findFirst({
            where: { id: invoiceId, userId },
            select: invoiceDetailSelect,
        });

        if (!invoice) {
            throw new AppError('Fatura não encontrada.', 404);
        }

        if (invoice.status === 'PAID') {
            throw new AppError('Esta fatura já se encontra quitada (PAID).', 400);
        }

        const summary = computeInvoiceSummary(invoice);

        if (summary.grossTotalCents <= 0) {
            throw new AppError(
                'Não é possível registrar pagamento para uma fatura sem lançamentos ativos.',
                400,
            );
        }

        if (summary.remainingAmountCents <= 0) {
            throw new AppError(
                'Não há saldo pendente restante para pagamento nesta fatura.',
                400,
            );
        }

        const effectiveAmountCents = amountCents ?? summary.remainingAmountCents;

        if (effectiveAmountCents > summary.remainingAmountCents) {
            throw new AppError(
                `O valor informado (${effectiveAmountCents} centavos) ultrapassa o saldo restante da fatura (${summary.remainingAmountCents} centavos).`,
                400,
            );
        }

        const createdPayment = await tx.transaction.create({
            data: {
                userId,
                accountId: paymentAccountId,
                invoiceId: null,
                paidInvoiceId: invoice.id,
                categoryId: null,
                subcategoryId: null,
                merchantId: null,
                description: `Pagamento Fatura ${invoice.account.name} (${formatMonthReference(invoice.referenceYear, invoice.referenceMonth)})`,
                type: 'INVOICE_PAYMENT',
                costNature: null,
                amountCents: effectiveAmountCents,
                transactionDate: parsedPaymentDate,
                dueDate: invoice.dueDate,
                paidAt: parsedPaidAt,
                status: 'PAID',
                notes: notes ?? null,
            },
            select: {
                id: true,
                description: true,
                amountCents: true,
                transactionDate: true,
                dueDate: true,
                paidAt: true,
                status: true,
                notes: true,
                account: {
                    select: {
                        id: true,
                        name: true,
                        type: true,
                    },
                },
            },
        });

        const newPaidTotalCents = summary.paidAmountCents + effectiveAmountCents;
        const isFullyPaid = newPaidTotalCents >= summary.grossTotalCents;

        if (isFullyPaid) {
            await tx.creditCardInvoice.update({
                where: { id: invoice.id },
                data: { status: 'PAID' },
            });

            await tx.transaction.updateMany({
                where: {
                    userId,
                    invoiceId: invoice.id,
                    status: { in: ['PENDING', 'OVERDUE'] },
                },
                data: {
                    status: 'PAID',
                    paidAt: parsedPaidAt,
                },
            });
        }

        const updatedInvoice = await tx.creditCardInvoice.findUniqueOrThrow({
            where: { id: invoice.id },
            select: invoiceDetailSelect,
        });

        return {
            payment: formatPaymentItem(createdPayment),
            invoice: formatInvoiceDetail(updatedInvoice),
        };
    });

    return result;
}

/**
 * Estorna um pagamento (INVOICE_PAYMENT) da fatura de forma atômica,
 * reabrindo a fatura e revertendo despesas pagas caso o total pago fique menor que o total bruto.
 */
export async function reverseInvoicePaymentService(
    userId: string,
    invoiceId: string,
    paymentId: string,
) {
    const updatedInvoice = await prisma.$transaction(async (tx) => {
        const invoice = await tx.creditCardInvoice.findFirst({
            where: { id: invoiceId, userId },
            select: {
                id: true,
                status: true,
                closingDate: true,
            },
        });

        if (!invoice) {
            throw new AppError('Fatura não encontrada.', 404);
        }

        const payment = await tx.transaction.findFirst({
            where: {
                id: paymentId,
                userId,
                paidInvoiceId: invoiceId,
                type: 'INVOICE_PAYMENT',
            },
            select: { id: true },
        });

        if (!payment) {
            throw new AppError(
                'Pagamento de fatura não encontrado para esta fatura.',
                404,
            );
        }

        await tx.transaction.delete({
            where: { id: payment.id },
        });

        const reloaded = await tx.creditCardInvoice.findUniqueOrThrow({
            where: { id: invoiceId },
            select: invoiceDetailSelect,
        });

        const summary = computeInvoiceSummary(reloaded);

        if (
            reloaded.status === 'PAID' &&
            summary.paidAmountCents < summary.grossTotalCents
        ) {
            const todayUtc = parseDateOnly(getTodayDateOnlyUtc());
            const revertedStatus =
                todayUtc >= reloaded.closingDate ? 'CLOSED' : 'OPEN';

            await tx.creditCardInvoice.update({
                where: { id: invoiceId },
                data: { status: revertedStatus },
            });

            await tx.transaction.updateMany({
                where: {
                    userId,
                    invoiceId,
                    status: 'PAID',
                },
                data: {
                    status: 'PENDING',
                    paidAt: null,
                },
            });
        }

        return tx.creditCardInvoice.findUniqueOrThrow({
            where: { id: invoiceId },
            select: invoiceDetailSelect,
        });
    });

    return {
        message: 'Pagamento de fatura estornado com sucesso.',
        invoice: formatInvoiceDetail(updatedInvoice),
    };
}