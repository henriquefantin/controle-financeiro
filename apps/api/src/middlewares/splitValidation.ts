import { z } from 'zod';

const reimbursementStatusEnum = z.enum(['PENDING', 'RECEIVED']);
const splitModeEnum = z.enum(['FULL', 'FIXED_AMOUNT', 'PERCENTAGE']);
const installmentSplitScopeEnum = z.enum(['pending', 'all']);
const transactionTypeEnum = z.enum([
    'INCOME',
    'EXPENSE',
    'TRANSFER',
    'INVOICE_PAYMENT',
]);
const transactionStatusEnum = z.enum([
    'PENDING',
    'PAID',
    'OVERDUE',
    'CANCELLED',
]);
const invoiceStatusEnum = z.enum(['OPEN', 'CLOSED', 'PAID']);

const monthOnlySchema = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês deve estar no formato YYYY-MM.');

const receivedAtSchema = z
    .string()
    .refine(
        (value) =>
            /^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isNaN(Date.parse(value)),
        'receivedAt deve ser YYYY-MM-DD ou ISO 8601 válido.',
    );

const booleanQuerySchema = z
    .enum(['true', 'false'])
    .transform((value) => value === 'true');

const errorResponseSchema = z.object({
    message: z.string(),
    errors: z
        .array(
            z.object({
                field: z.string(),
                message: z.string(),
            }),
        )
        .optional(),
});

const splitTransactionSummarySchema = z.object({
    id: z.string(),
    description: z.string(),
    type: transactionTypeEnum,
    amountCents: z.number(),
    installmentNumber: z.number().nullable(),
    totalInstallments: z.number().nullable(),
    installmentGroupId: z.string().nullable(),
    transactionDate: z.string(),
    dueDate: z.string(),
    status: transactionStatusEnum,
    account: z.object({
        id: z.string(),
        name: z.string(),
        type: z.enum(['CHECKING', 'CASH', 'CREDIT_CARD', 'SAVINGS']),
    }),
    invoice: z
        .object({
            id: z.string(),
            referenceYear: z.number(),
            referenceMonth: z.number(),
            dueDate: z.string(),
            status: invoiceStatusEnum,
        })
        .nullable(),
});

const splitResponseSchema = z.object({
    id: z.string(),
    transactionId: z.string(),
    personName: z.string(),
    amountCents: z.number(),
    isReimbursable: z.boolean(),
    reimbursementStatus: reimbursementStatusEnum,
    receivedAt: z.string().nullable(),
    createdAt: z.string(),
    transaction: splitTransactionSummarySchema,
});

const personSummarySchema = z.object({
    personName: z.string(),
    splitsCount: z.number(),
    totalAmountCents: z.number(),
    reimbursableAmountCents: z.number(),
    pendingReimbursementCents: z.number(),
    receivedReimbursementCents: z.number(),
});

// ==================== PARAMS & QUERIES ====================

export const splitParamsSchema = z.object({
    id: z.string().uuid('ID do rateio inválido.'),
});

export const splitInstallmentGroupParamsSchema = z.object({
    groupId: z.string().uuid('ID do parcelamento inválido.'),
});

export const listSplitsQuerySchema = z.object({
    personName: z.string().trim().min(1).max(80).optional(),
    reimbursementStatus: reimbursementStatusEnum.optional(),
    isReimbursable: booleanQuerySchema.optional(),
    month: monthOnlySchema.optional(),
    transactionId: z.string().uuid().optional(),
    invoiceId: z.string().uuid().optional(),
    installmentGroupId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ==================== BODIES ====================

export const createSplitBodySchema = z
    .object({
        transactionId: z.string().uuid('ID do lançamento inválido.'),
        personName: z
            .string()
            .trim()
            .min(2, 'Nome da pessoa deve ter pelo menos 2 caracteres.')
            .max(80, 'Nome da pessoa deve ter no máximo 80 caracteres.'),
        amountCents: z
            .number()
            .int('O valor do rateio deve ser um número inteiro em centavos.')
            .min(1, 'O valor do rateio deve ser maior que zero.'),
        isReimbursable: z.boolean().default(true),
        reimbursementStatus: reimbursementStatusEnum.default('PENDING'),
        receivedAt: receivedAtSchema.nullable().optional(),
    })
    .superRefine((data, ctx) => {
        if (!data.isReimbursable && data.reimbursementStatus === 'RECEIVED') {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['reimbursementStatus'],
                message:
                    'Rateios não reembolsáveis (isReimbursable=false) não podem ser marcados como RECEIVED.',
            });
        }

        if (data.reimbursementStatus !== 'RECEIVED' && data.receivedAt) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['receivedAt'],
                message:
                    'receivedAt só pode ser informado quando reimbursementStatus for RECEIVED.',
            });
        }
    });

export const createInstallmentGroupSplitsBodySchema = z
    .object({
        personName: z
            .string()
            .trim()
            .min(2, 'Nome da pessoa deve ter pelo menos 2 caracteres.')
            .max(80, 'Nome da pessoa deve ter no máximo 80 caracteres.'),
        mode: splitModeEnum.default('FULL'),
        amountCents: z
            .number()
            .int('O valor em centavos deve ser inteiro.')
            .min(1, 'O valor deve ser maior que zero.')
            .optional(),
        percentage: z
            .number()
            .gt(0, 'O percentual deve ser maior que 0.')
            .lte(100, 'O percentual não pode ultrapassar 100.')
            .optional(),
        scope: installmentSplitScopeEnum.default('pending'),
        isReimbursable: z.boolean().default(true),
    })
    .superRefine((data, ctx) => {
        if (data.mode === 'FIXED_AMOUNT' && data.amountCents === undefined) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['amountCents'],
                message: 'Informe amountCents quando mode for FIXED_AMOUNT.',
            });
        }

        if (data.mode !== 'FIXED_AMOUNT' && data.amountCents !== undefined) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['amountCents'],
                message: 'amountCents só deve ser enviado quando mode for FIXED_AMOUNT.',
            });
        }

        if (data.mode === 'PERCENTAGE' && data.percentage === undefined) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['percentage'],
                message: 'Informe percentage quando mode for PERCENTAGE.',
            });
        }

        if (data.mode !== 'PERCENTAGE' && data.percentage !== undefined) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['percentage'],
                message: 'percentage só deve ser enviado quando mode for PERCENTAGE.',
            });
        }
    });

export const updateSplitBodySchema = z
    .object({
        personName: z.string().trim().min(2).max(80).optional(),
        amountCents: z
            .number()
            .int('O valor do rateio deve ser um número inteiro em centavos.')
            .min(1, 'O valor do rateio deve ser maior que zero.')
            .optional(),
        isReimbursable: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Informe ao menos um campo para atualização.',
    });

export const updateSplitStatusBodySchema = z
    .object({
        reimbursementStatus: reimbursementStatusEnum,
        receivedAt: receivedAtSchema.nullable().optional(),
    })
    .superRefine((data, ctx) => {
        if (data.reimbursementStatus !== 'RECEIVED' && data.receivedAt) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['receivedAt'],
                message:
                    'receivedAt só pode ser enviado quando reimbursementStatus for RECEIVED.',
            });
        }
    });

// ==================== TIPOS INFERIDOS ====================

export type SplitParams = z.infer<typeof splitParamsSchema>;
export type SplitInstallmentGroupParams = z.infer<
    typeof splitInstallmentGroupParamsSchema
>;
export type ListSplitsQuery = z.infer<typeof listSplitsQuerySchema>;
export type CreateSplitBody = z.infer<typeof createSplitBodySchema>;
export type CreateInstallmentGroupSplitsBody = z.infer<
    typeof createInstallmentGroupSplitsBodySchema
>;
export type UpdateSplitBody = z.infer<typeof updateSplitBodySchema>;
export type UpdateSplitStatusBody = z.infer<typeof updateSplitStatusBodySchema>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const listSplitsSchema = {
    tags: ['Splits'],
    summary:
        'Lista rateios/reembolsos com filtros, paginação, resumo global e saldo por pessoa',
    security: [{ bearerAuth: [] }],
    querystring: listSplitsQuerySchema,
    response: {
        200: z.object({
            splits: z.array(splitResponseSchema),
            pagination: z.object({
                page: z.number(),
                pageSize: z.number(),
                total: z.number(),
                totalPages: z.number(),
            }),
            summary: z.object({
                totalAmountCents: z.number(),
                totalReimbursableCents: z.number(),
                pendingReimbursementCents: z.number(),
                receivedReimbursementCents: z.number(),
            }),
            byPerson: z.array(personSummarySchema),
        }),
        401: errorResponseSchema,
    },
};

export const getSplitByIdSchema = {
    tags: ['Splits'],
    summary: 'Retorna detalhes de um rateio específico',
    security: [{ bearerAuth: [] }],
    params: splitParamsSchema,
    response: {
        200: z.object({ split: splitResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createSplitSchema = {
    tags: ['Splits'],
    summary: 'Cria um rateio/reembolso de terceiro em uma despesa',
    security: [{ bearerAuth: [] }],
    body: createSplitBodySchema,
    response: {
        201: z.object({ split: splitResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createInstallmentGroupSplitsSchema = {
    tags: ['Splits'],
    summary:
        'Replica um rateio/reembolso em lote para as parcelas de um InstallmentGroup',
    security: [{ bearerAuth: [] }],
    params: splitInstallmentGroupParamsSchema,
    body: createInstallmentGroupSplitsBodySchema,
    response: {
        201: z.object({
            createdCount: z.number(),
            totalSplitAmountCents: z.number(),
            splits: z.array(splitResponseSchema),
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const updateSplitSchema = {
    tags: ['Splits'],
    summary: 'Atualiza pessoa, valor ou flag reembolsável de um rateio',
    security: [{ bearerAuth: [] }],
    params: splitParamsSchema,
    body: updateSplitBodySchema,
    response: {
        200: z.object({ split: splitResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const updateSplitStatusSchema = {
    tags: ['Splits'],
    summary: 'Marca reembolso como RECEIVED ou reverte para PENDING',
    security: [{ bearerAuth: [] }],
    params: splitParamsSchema,
    body: updateSplitStatusBodySchema,
    response: {
        200: z.object({ split: splitResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const deleteSplitSchema = {
    tags: ['Splits'],
    summary: 'Remove um rateio de uma despesa',
    security: [{ bearerAuth: [] }],
    params: splitParamsSchema,
    response: {
        200: z.object({ message: z.string() }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};