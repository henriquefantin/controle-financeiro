import { z } from 'zod';

export const accountTypeEnum = z.enum([
    'CHECKING',
    'CASH',
    'CREDIT_CARD',
    'SAVINGS',
]);

const accountResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    type: accountTypeEnum,
    closingDay: z.number().int().nullable(),
    dueDay: z.number().int().nullable(),
    creditLimitCents: z.number().int().nullable(),
    initialBalanceCents: z.number().int(),
    isArchived: z.boolean(),
});

const errorResponseSchema = z.object({
    message: z.string(),
});

// Schemas de parâmetros, query e body
export const accountParamsSchema = z.object({
    id: z.string().uuid('ID da conta inválido.'),
});

export const listAccountsQuerySchema = z.object({
    includeArchived: z.enum(['true', 'false']).optional(),
    type: accountTypeEnum.optional(),
});

export const createAccountBodySchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Nome deve ter pelo menos 2 caracteres.')
            .max(60, 'Nome deve ter no máximo 60 caracteres.'),
        type: accountTypeEnum,
        closingDay: z.number().int().min(1).max(31).nullable().optional(),
        dueDay: z.number().int().min(1).max(31).nullable().optional(),
        creditLimitCents: z.number().int().min(0).nullable().optional(),
        initialBalanceCents: z.number().int().default(0),
    })
    .superRefine((data, ctx) => {
        if (data.type === 'CREDIT_CARD') {
            if (data.closingDay == null) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['closingDay'],
                    message: 'Dia de fechamento é obrigatório para cartões de crédito.',
                });
            }

            if (data.dueDay == null) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['dueDay'],
                    message: 'Dia de vencimento é obrigatório para cartões de crédito.',
                });
            }
        }
    });

export const updateAccountBodySchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Nome deve ter pelo menos 2 caracteres.')
            .max(60, 'Nome deve ter no máximo 60 caracteres.')
            .optional(),
        closingDay: z.number().int().min(1).max(31).optional(),
        dueDay: z.number().int().min(1).max(31).optional(),
        creditLimitCents: z.number().int().min(0).nullable().optional(),
        initialBalanceCents: z.number().int().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Informe ao menos um campo para atualização.',
    });

export const archiveAccountBodySchema = z.object({
    isArchived: z.boolean(),
});

// Tipos extraídos para o Controller
export type AccountParams = z.infer<typeof accountParamsSchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
export type CreateAccountBody = z.infer<typeof createAccountBodySchema>;
export type UpdateAccountBody = z.infer<typeof updateAccountBodySchema>;
export type ArchiveAccountBody = z.infer<typeof archiveAccountBodySchema>;

// Schemas completos das rotas (validação + Swagger)

export const listAccountsSchema = {
    tags: ['Accounts'],
    summary: 'Lista as contas e cartões do usuário autenticado',
    security: [{ bearerAuth: [] }],
    querystring: listAccountsQuerySchema,
    response: {
        200: z.object({ accounts: z.array(accountResponseSchema) }),
        401: errorResponseSchema,
    },
};

export const getAccountByIdSchema = {
    tags: ['Accounts'],
    summary: 'Retorna os detalhes de uma conta específica',
    security: [{ bearerAuth: [] }],
    params: accountParamsSchema,
    response: {
        200: z.object({ account: accountResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createAccountSchema = {
    tags: ['Accounts'],
    summary: 'Cria uma nova conta bancária, carteira em dinheiro ou cartão de crédito',
    security: [{ bearerAuth: [] }],
    body: createAccountBodySchema,
    response: {
        201: z.object({ account: accountResponseSchema }),
        401: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const updateAccountSchema = {
    tags: ['Accounts'],
    summary: 'Atualiza os dados de uma conta ou cartão existente',
    security: [{ bearerAuth: [] }],
    params: accountParamsSchema,
    body: updateAccountBodySchema,
    response: {
        200: z.object({ account: accountResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const archiveAccountSchema = {
    tags: ['Accounts'],
    summary: 'Arquiva ou reativa uma conta sem apagar seu histórico',
    security: [{ bearerAuth: [] }],
    params: accountParamsSchema,
    body: archiveAccountBodySchema,
    response: {
        200: z.object({ account: accountResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};