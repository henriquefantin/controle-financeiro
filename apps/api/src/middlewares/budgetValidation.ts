import { z } from 'zod';

const budgetStatusEnum = z.enum(['ON_TRACK', 'WARNING', 'EXCEEDED']);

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

const subcategoryBreakdownItemSchema = z.object({
    subcategoryId: z.string().nullable(),
    subcategoryName: z.string(),
    grossSpentCents: z.number(),
    reimbursableCents: z.number(),
    actualAmountCents: z.number(),
    transactionsCount: z.number(),
});

const budgetItemResponseSchema = z.object({
    id: z.string(),
    referenceYear: z.number(),
    referenceMonth: z.number(),
    categoryId: z.string(),
    subcategoryId: z.string().nullable(),
    plannedAmountCents: z.number(),
    grossSpentCents: z.number(),
    reimbursableCents: z.number(),
    actualAmountCents: z.number(),
    remainingAmountCents: z.number(),
    exceededAmountCents: z.number(),
    usagePercent: z.number(),
    status: budgetStatusEnum,
    transactionsCount: z.number(),
    category: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        icon: z.string().nullable(),
    }),
    subcategory: z
        .object({
            id: z.string(),
            name: z.string(),
        })
        .nullable(),
    subcategoryBreakdown: z.array(subcategoryBreakdownItemSchema),
    createdAt: z.string(),
    updatedAt: z.string(),
});

// ==================== PARAMS & QUERIES ====================

export const budgetParamsSchema = z.object({
    id: z.string().uuid('ID do orçamento inválido.'),
});

export const listBudgetsQuerySchema = z.object({
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    categoryId: z.string().uuid().optional(),
});

// ==================== BODIES ====================

export const upsertBudgetBodySchema = z.object({
    referenceYear: z
        .number()
        .int('Ano de referência deve ser inteiro.')
        .min(2000)
        .max(2100),
    referenceMonth: z
        .number()
        .int('Mês de referência deve ser inteiro.')
        .min(1)
        .max(12),
    categoryId: z.string().uuid('ID da categoria inválido.'),
    subcategoryId: z
        .string()
        .uuid('ID da subcategoria inválido.')
        .nullable()
        .optional(),
    plannedAmountCents: z
        .number()
        .int('O valor planejado deve ser um número inteiro em centavos.')
        .min(1, 'O valor planejado deve ser maior que zero.'),
});

export const copyBudgetsMonthBodySchema = z
    .object({
        sourceYear: z.number().int().min(2000).max(2100),
        sourceMonth: z.number().int().min(1).max(12),
        targetYear: z.number().int().min(2000).max(2100),
        targetMonth: z.number().int().min(1).max(12),
        overwrite: z.boolean().default(false),
    })
    .superRefine((data, ctx) => {
        if (
            data.sourceYear === data.targetYear &&
            data.sourceMonth === data.targetMonth
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['targetMonth'],
                message: 'O mês de destino deve ser diferente do mês de origem.',
            });
        }
    });

// ==================== TIPOS INFERIDOS ====================

export type BudgetParams = z.infer<typeof budgetParamsSchema>;
export type ListBudgetsQuery = z.infer<typeof listBudgetsQuerySchema>;
export type UpsertBudgetBody = z.infer<typeof upsertBudgetBodySchema>;
export type CopyBudgetsMonthBody = z.infer<typeof copyBudgetsMonthBodySchema>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const listBudgetsSchema = {
    tags: ['Budgets'],
    summary:
        'Lista os orçamentos do mês comparando Previsto vs. Realizado líquido (abatendo reembolsos)',
    security: [{ bearerAuth: [] }],
    querystring: listBudgetsQuerySchema,
    response: {
        200: z.object({
            referenceYear: z.number(),
            referenceMonth: z.number(),
            budgets: z.array(budgetItemResponseSchema),
            summary: z.object({
                budgetsCount: z.number(),
                totalPlannedCents: z.number(),
                totalGrossSpentCents: z.number(),
                totalReimbursableCents: z.number(),
                totalActualCents: z.number(),
                totalRemainingCents: z.number(),
                overallUsagePercent: z.number(),
                onTrackCount: z.number(),
                warningCount: z.number(),
                exceededCount: z.number(),
            }),
        }),
        401: errorResponseSchema,
    },
};

export const upsertBudgetSchema = {
    tags: ['Budgets'],
    summary:
        'Cria ou atualiza o teto de orçamento para uma categoria ou subcategoria no mês',
    security: [{ bearerAuth: [] }],
    body: upsertBudgetBodySchema,
    response: {
        200: z.object({
            created: z.boolean(),
            budget: budgetItemResponseSchema,
        }),
        201: z.object({
            created: z.boolean(),
            budget: budgetItemResponseSchema,
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const copyBudgetsMonthSchema = {
    tags: ['Budgets'],
    summary: 'Copia os orçamentos planejados de um mês de origem para outro mês',
    security: [{ bearerAuth: [] }],
    body: copyBudgetsMonthBodySchema,
    response: {
        200: z.object({
            source: z.string(),
            target: z.string(),
            createdCount: z.number(),
            updatedCount: z.number(),
            skippedCount: z.number(),
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const deleteBudgetSchema = {
    tags: ['Budgets'],
    summary: 'Remove um orçamento mensal',
    security: [{ bearerAuth: [] }],
    params: budgetParamsSchema,
    response: {
        200: z.object({ message: z.string() }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};