import { z } from 'zod';

const ruleTransactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);
const transactionTypeResponseEnum = z.enum([
    'INCOME',
    'EXPENSE',
    'TRANSFER',
    'INVOICE_PAYMENT',
]);
const costNatureEnum = z.enum([
    'FIXED',
    'VARIABLE',
    'SUBSCRIPTION',
    'SEASONAL',
]);
const accountTypeEnum = z.enum(['CHECKING', 'CASH', 'CREDIT_CARD', 'SAVINGS']);
const transactionStatusEnum = z.enum([
    'PENDING',
    'PAID',
    'OVERDUE',
    'CANCELLED',
]);
const alertUrgencyEnum = z.enum(['OVERDUE', 'TODAY', 'UPCOMING']);

function isValidDateOnly(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

const dateOnlySchema = z
    .string()
    .refine(isValidDateOnly, 'Data inválida. Utilize uma data real em YYYY-MM-DD.');

const monthOnlySchema = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês deve estar no formato YYYY-MM.');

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

const recurringRuleResponseSchema = z.object({
    id: z.string(),
    accountId: z.string(),
    categoryId: z.string(),
    subcategoryId: z.string().nullable(),
    merchantId: z.string().nullable(),
    description: z.string(),
    type: transactionTypeResponseEnum,
    costNature: costNatureEnum,
    expectedAmountCents: z.number(),
    isVariableAmount: z.boolean(),
    dayOfMonth: z.number(),
    startDate: z.string(),
    endDate: z.string().nullable(),
    cancelReminderDate: z.string().nullable(),
    isActive: z.boolean(),
    createdAt: z.string(),
    updatedAt: z.string(),
    account: z.object({
        id: z.string(),
        name: z.string(),
        type: accountTypeEnum,
        isArchived: z.boolean(),
    }),
    category: z.object({
        id: z.string(),
        name: z.string(),
        type: z.enum(['INCOME', 'EXPENSE']),
        color: z.string(),
        icon: z.string().nullable(),
    }),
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
});

const alertItemSchema = z.object({
    rule: recurringRuleResponseSchema,
    cancelReminderDate: z.string(),
    daysUntilReminder: z.number(),
    urgency: alertUrgencyEnum,
});

const generatedTransactionSummarySchema = z.object({
    id: z.string(),
    recurringRuleId: z.string().nullable(),
    description: z.string(),
    type: transactionTypeResponseEnum,
    costNature: costNatureEnum.nullable(),
    amountCents: z.number(),
    transactionDate: z.string(),
    dueDate: z.string(),
    status: transactionStatusEnum,
    invoiceId: z.string().nullable(),
    notes: z.string().nullable(),
});

const skippedRuleSchema = z.object({
    ruleId: z.string(),
    description: z.string(),
    reason: z.enum([
        'ALREADY_GENERATED',
        'OUT_OF_DATE_RANGE',
        'ARCHIVED_ACCOUNT',
        'INVOICE_UNAVAILABLE',
    ]),
    message: z.string(),
});

// ==================== PARAMS & QUERIES ====================

export const recurringRuleParamsSchema = z.object({
    id: z.string().uuid('ID da recorrência inválido.'),
});

export const listRecurringRulesQuerySchema = z.object({
    isActive: booleanQuerySchema.optional(),
    type: ruleTransactionTypeEnum.optional(),
    costNature: costNatureEnum.optional(),
    accountId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    isVariableAmount: booleanQuerySchema.optional(),
    search: z.string().trim().min(1).max(80).optional(),
});

export const listRecurringAlertsQuerySchema = z.object({
    daysAhead: z.coerce.number().int().min(0).max(365).default(30),
    includeOverdue: booleanQuerySchema.default(true),
});

// ==================== BODIES ====================

export const createRecurringRuleBodySchema = z
    .object({
        accountId: z.string().uuid('ID da conta inválido.'),
        categoryId: z.string().uuid('ID da categoria inválido.'),
        subcategoryId: z.string().uuid('ID da subcategoria inválido.').nullable().optional(),
        merchantId: z.string().uuid('ID do estabelecimento inválido.').nullable().optional(),
        description: z
            .string()
            .trim()
            .min(2, 'Descrição deve ter pelo menos 2 caracteres.')
            .max(120, 'Descrição deve ter no máximo 120 caracteres.'),
        type: ruleTransactionTypeEnum.default('EXPENSE'),
        costNature: costNatureEnum.default('FIXED'),
        expectedAmountCents: z
            .number()
            .int('O valor esperado deve ser um número inteiro em centavos.')
            .min(1, 'O valor esperado deve ser maior que zero.'),
        isVariableAmount: z.boolean().default(false),
        dayOfMonth: z
            .number()
            .int('O dia do mês deve ser inteiro.')
            .min(1, 'O dia do mês deve ser entre 1 e 31.')
            .max(31, 'O dia do mês deve ser entre 1 e 31.'),
        startDate: dateOnlySchema,
        endDate: dateOnlySchema.nullable().optional(),
        cancelReminderDate: dateOnlySchema.nullable().optional(),
        isActive: z.boolean().default(true),
    })
    .superRefine((data, ctx) => {
        if (data.endDate && data.endDate < data.startDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['endDate'],
                message: 'endDate não pode ser anterior a startDate.',
            });
        }
    });

export const updateRecurringRuleBodySchema = z
    .object({
        accountId: z.string().uuid('ID da conta inválido.').optional(),
        categoryId: z.string().uuid('ID da categoria inválido.').optional(),
        subcategoryId: z.string().uuid('ID da subcategoria inválido.').nullable().optional(),
        merchantId: z.string().uuid('ID do estabelecimento inválido.').nullable().optional(),
        description: z.string().trim().min(2).max(120).optional(),
        costNature: costNatureEnum.optional(),
        expectedAmountCents: z
            .number()
            .int('O valor esperado deve ser um número inteiro em centavos.')
            .min(1, 'O valor esperado deve ser maior que zero.')
            .optional(),
        isVariableAmount: z.boolean().optional(),
        dayOfMonth: z.number().int().min(1).max(31).optional(),
        startDate: dateOnlySchema.optional(),
        endDate: dateOnlySchema.nullable().optional(),
        cancelReminderDate: dateOnlySchema.nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Informe ao menos um campo para atualização.',
    });

export const updateRecurringRuleStatusBodySchema = z.object({
    isActive: z.boolean(),
});

export const generateRecurringBodySchema = z.object({
    month: monthOnlySchema,
    ruleIds: z.array(z.string().uuid('ID de regra inválido.')).min(1).optional(),
});

// ==================== TIPOS INFERIDOS ====================

export type RecurringRuleParams = z.infer<typeof recurringRuleParamsSchema>;
export type ListRecurringRulesQuery = z.infer<typeof listRecurringRulesQuerySchema>;
export type ListRecurringAlertsQuery = z.infer<typeof listRecurringAlertsQuerySchema>;
export type CreateRecurringRuleBody = z.infer<typeof createRecurringRuleBodySchema>;
export type UpdateRecurringRuleBody = z.infer<typeof updateRecurringRuleBodySchema>;
export type UpdateRecurringRuleStatusBody = z.infer<
    typeof updateRecurringRuleStatusBodySchema
>;
export type GenerateRecurringBody = z.infer<typeof generateRecurringBodySchema>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const listRecurringRulesSchema = {
    tags: ['Recurring Rules'],
    summary: 'Lista regras de recorrência (fixas, variáveis, assinaturas e receitas) com resumo mensal',
    security: [{ bearerAuth: [] }],
    querystring: listRecurringRulesQuerySchema,
    response: {
        200: z.object({
            recurringRules: z.array(recurringRuleResponseSchema),
            summary: z.object({
                activeCount: z.number(),
                inactiveCount: z.number(),
                monthlyExpectedIncomeCents: z.number(),
                monthlyExpectedExpenseCents: z.number(),
                monthlyExpectedNetCents: z.number(),
            }),
        }),
        401: errorResponseSchema,
    },
};

export const listRecurringAlertsSchema = {
    tags: ['Recurring Rules'],
    summary: 'Lista assinaturas/recorrências ativas com lembrete de cancelamento próximo ou vencido',
    security: [{ bearerAuth: [] }],
    querystring: listRecurringAlertsQuerySchema,
    response: {
        200: z.object({
            referenceDate: z.string(),
            daysAhead: z.number(),
            alerts: z.array(alertItemSchema),
        }),
        401: errorResponseSchema,
    },
};

export const getRecurringRuleByIdSchema = {
    tags: ['Recurring Rules'],
    summary: 'Retorna detalhes de uma regra de recorrência específica',
    security: [{ bearerAuth: [] }],
    params: recurringRuleParamsSchema,
    response: {
        200: z.object({ recurringRule: recurringRuleResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createRecurringRuleSchema = {
    tags: ['Recurring Rules'],
    summary: 'Cadastra uma nova regra de recorrência',
    security: [{ bearerAuth: [] }],
    body: createRecurringRuleBodySchema,
    response: {
        201: z.object({ recurringRule: recurringRuleResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const updateRecurringRuleSchema = {
    tags: ['Recurring Rules'],
    summary: 'Atualiza uma regra de recorrência (afeta apenas gerações futuras)',
    security: [{ bearerAuth: [] }],
    params: recurringRuleParamsSchema,
    body: updateRecurringRuleBodySchema,
    response: {
        200: z.object({ recurringRule: recurringRuleResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const updateRecurringRuleStatusSchema = {
    tags: ['Recurring Rules'],
    summary: 'Ativa ou desativa uma regra de recorrência sem apagar histórico',
    security: [{ bearerAuth: [] }],
    params: recurringRuleParamsSchema,
    body: updateRecurringRuleStatusBodySchema,
    response: {
        200: z.object({ recurringRule: recurringRuleResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const deleteRecurringRuleSchema = {
    tags: ['Recurring Rules'],
    summary: 'Remove uma regra de recorrência (mantém lançamentos históricos intactos)',
    security: [{ bearerAuth: [] }],
    params: recurringRuleParamsSchema,
    response: {
        200: z.object({ message: z.string() }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const generateRecurringSchema = {
    tags: ['Recurring Rules'],
    summary: 'Gera de forma idempotente os lançamentos das recorrências ativas para um mês (YYYY-MM)',
    security: [{ bearerAuth: [] }],
    body: generateRecurringBodySchema,
    response: {
        200: z.object({
            month: z.string(),
            summary: z.object({
                evaluatedCount: z.number(),
                createdCount: z.number(),
                skippedCount: z.number(),
            }),
            created: z.array(generatedTransactionSummarySchema),
            skipped: z.array(skippedRuleSchema),
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
    },
};