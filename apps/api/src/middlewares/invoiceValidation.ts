import { z } from 'zod';

const invoiceStatusEnum = z.enum(['OPEN', 'CLOSED', 'PAID']);
const manualInvoiceStatusEnum = z.enum(['OPEN', 'CLOSED']);
const accountTypeEnum = z.enum(['CHECKING', 'CASH', 'CREDIT_CARD', 'SAVINGS']);
const costNatureEnum = z.enum(['FIXED', 'VARIABLE', 'SUBSCRIPTION', 'SEASONAL']);
const transactionStatusEnum = z.enum([
    'PENDING',
    'PAID',
    'OVERDUE',
    'CANCELLED',
]);
const reimbursementStatusEnum = z.enum(['PENDING', 'RECEIVED']);

const dateOnlySchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD.')
    .refine((value) => {
        const [year, month, day] = value.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
        );
    }, 'Data inválida no calendário.');

const errorResponseSchema = z.object({
    message: z.string(),
});

const invoiceAccountSchema = z.object({
    id: z.string(),
    name: z.string(),
    closingDay: z.number().nullable(),
    dueDay: z.number().nullable(),
    creditLimitCents: z.number().nullable(),
});

const invoiceSummaryTotalsSchema = z.object({
    grossTotalCents: z.number(),
    reimbursableTotalCents: z.number(),
    netTotalCents: z.number(),
    paidAmountCents: z.number(),
    remainingAmountCents: z.number(),
    expensesCount: z.number(),
    paymentsCount: z.number(),
});

const invoiceListItemSchema = z.object({
    id: z.string(),
    accountId: z.string(),
    referenceYear: z.number(),
    referenceMonth: z.number(),
    closingDate: z.string(),
    dueDate: z.string(),
    status: invoiceStatusEnum,
    account: invoiceAccountSchema,
    summary: invoiceSummaryTotalsSchema,
    createdAt: z.string(),
    updatedAt: z.string(),
});

const invoiceSplitItemSchema = z.object({
    id: z.string(),
    personName: z.string(),
    amountCents: z.number(),
    isReimbursable: z.boolean(),
    reimbursementStatus: reimbursementStatusEnum,
    receivedAt: z.string().nullable(),
});

const invoiceExpenseItemSchema = z.object({
    id: z.string(),
    description: z.string(),
    costNature: costNatureEnum.nullable(),
    amountCents: z.number(),
    reimbursableAmountCents: z.number(),
    netAmountCents: z.number(),
    installmentNumber: z.number().nullable(),
    totalInstallments: z.number().nullable(),
    installmentGroupId: z.string().nullable(),
    transactionDate: z.string(),
    dueDate: z.string(),
    paidAt: z.string().nullable(),
    status: transactionStatusEnum,
    notes: z.string().nullable(),
    category: z
        .object({
            id: z.string(),
            name: z.string(),
            color: z.string(),
            icon: z.string().nullable(),
        })
        .nullable(),
    subcategory: z
        .object({
            id: z.string(),
            name: z.string(),
        })
        .nullable(),
    merchant: z
        .object({
            id: z.string(),
            name: z.string(),
        })
        .nullable(),
    splits: z.array(invoiceSplitItemSchema),
});

const invoicePaymentItemSchema = z.object({
    id: z.string(),
    description: z.string(),
    amountCents: z.number(),
    transactionDate: z.string(),
    dueDate: z.string(),
    paidAt: z.string().nullable(),
    status: transactionStatusEnum,
    notes: z.string().nullable(),
    account: z.object({
        id: z.string(),
        name: z.string(),
        type: accountTypeEnum,
    }),
});

const invoiceDetailSchema = invoiceListItemSchema.extend({
    expenses: z.array(invoiceExpenseItemSchema),
    payments: z.array(invoicePaymentItemSchema),
});

// ==================== PARAMS & QUERIES ====================

export const invoiceParamsSchema = z.object({
    id: z.string().uuid('ID da fatura inválido.'),
});

export const invoicePaymentParamsSchema = z.object({
    id: z.string().uuid('ID da fatura inválido.'),
    paymentId: z.string().uuid('ID do pagamento inválido.'),
});

export const listInvoicesQuerySchema = z.object({
    accountId: z.string().uuid('ID da conta inválido.').optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    status: invoiceStatusEnum.optional(),
});

// ==================== BODIES ====================

export const updateInvoiceStatusBodySchema = z.object({
    status: manualInvoiceStatusEnum,
});

export const payInvoiceBodySchema = z.object({
    paymentAccountId: z
        .string()
        .uuid('ID da conta pagadora inválido.'),
    amountCents: z
        .number()
        .int('O valor pago em centavos deve ser inteiro.')
        .min(1, 'O valor pago deve ser maior que zero.')
        .optional(),
    paymentDate: dateOnlySchema.optional(),
    notes: z.string().trim().max(500).nullable().optional(),
});

// ==================== TIPOS INFERIDOS ====================

export type InvoiceParams = z.infer<typeof invoiceParamsSchema>;
export type InvoicePaymentParams = z.infer<typeof invoicePaymentParamsSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type UpdateInvoiceStatusBody = z.infer<
    typeof updateInvoiceStatusBodySchema
>;
export type PayInvoiceBody = z.infer<typeof payInvoiceBodySchema>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const listInvoicesSchema = {
    tags: ['Invoices'],
    summary:
        'Lista faturas de cartão de crédito com totais brutos, abatimentos, custo líquido e saldo restante',
    security: [{ bearerAuth: [] }],
    querystring: listInvoicesQuerySchema,
    response: {
        200: z.object({
            invoices: z.array(invoiceListItemSchema),
            totals: z.object({
                grossTotalCents: z.number(),
                reimbursableTotalCents: z.number(),
                netTotalCents: z.number(),
                paidAmountCents: z.number(),
                remainingAmountCents: z.number(),
            }),
        }),
        401: errorResponseSchema,
    },
};

export const getInvoiceByIdSchema = {
    tags: ['Invoices'],
    summary:
        'Retorna a visualização consolidada da fatura com compras, rateios e histórico de pagamentos',
    security: [{ bearerAuth: [] }],
    params: invoiceParamsSchema,
    response: {
        200: z.object({ invoice: invoiceDetailSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const updateInvoiceStatusSchema = {
    tags: ['Invoices'],
    summary: 'Fecha (CLOSED) ou reabre (OPEN) uma fatura ainda não quitada',
    security: [{ bearerAuth: [] }],
    params: invoiceParamsSchema,
    body: updateInvoiceStatusBodySchema,
    response: {
        200: z.object({ invoice: invoiceListItemSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const payInvoiceSchema = {
    tags: ['Invoices'],
    summary:
        'Registra pagamento integral ou parcial da fatura (INVOICE_PAYMENT) sem dupla contagem',
    security: [{ bearerAuth: [] }],
    params: invoiceParamsSchema,
    body: payInvoiceBodySchema,
    response: {
        201: z.object({
            payment: invoicePaymentItemSchema,
            invoice: invoiceDetailSchema,
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const reverseInvoicePaymentSchema = {
    tags: ['Invoices'],
    summary:
        'Estorna um pagamento de fatura (INVOICE_PAYMENT) e reverte o status da fatura/despesas se necessário',
    security: [{ bearerAuth: [] }],
    params: invoicePaymentParamsSchema,
    response: {
        200: z.object({
            message: z.string(),
            invoice: invoiceDetailSchema,
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};