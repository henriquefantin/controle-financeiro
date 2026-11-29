import { z } from 'zod';

const categoryTypeEnum = z.enum(['INCOME', 'EXPENSE']);

const defaultSubcategoryResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    isArchived: z.boolean(),
    category: z.object({
        id: z.string(),
        name: z.string(),
        type: categoryTypeEnum,
        color: z.string(),
        icon: z.string().nullable(),
        isArchived: z.boolean(),
    }),
});

const merchantResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    defaultSubcategoryId: z.string().nullable(),
    isArchived: z.boolean(),
    defaultSubcategory: defaultSubcategoryResponseSchema.nullable(),
});

const errorResponseSchema = z.object({
    message: z.string(),
});

// Schemas de parâmetros e query
export const merchantParamsSchema = z.object({
    id: z.string().uuid('ID do estabelecimento inválido.'),
});

export const listMerchantsQuerySchema = z.object({
    includeArchived: z.enum(['true', 'false']).optional(),
    search: z.string().trim().max(80).optional(),
    defaultSubcategoryId: z
        .string()
        .uuid('ID da subcategoria inválido.')
        .optional(),
});

// Schemas de body
export const createMerchantBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome deve ter pelo menos 2 caracteres.')
        .max(80, 'Nome deve ter no máximo 80 caracteres.'),
    defaultSubcategoryId: z
        .string()
        .uuid('ID da subcategoria padrão inválido.')
        .nullable()
        .optional(),
});

export const updateMerchantBodySchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Nome deve ter pelo menos 2 caracteres.')
            .max(80, 'Nome deve ter no máximo 80 caracteres.')
            .optional(),
        defaultSubcategoryId: z
            .string()
            .uuid('ID da subcategoria padrão inválido.')
            .nullable()
            .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Informe ao menos um campo para atualização.',
    });

export const archiveMerchantBodySchema = z.object({
    isArchived: z.boolean(),
});

// Tipos extraídos para o Controller
export type MerchantParams = z.infer<typeof merchantParamsSchema>;
export type ListMerchantsQuery = z.infer<typeof listMerchantsQuerySchema>;
export type CreateMerchantBody = z.infer<typeof createMerchantBodySchema>;
export type UpdateMerchantBody = z.infer<typeof updateMerchantBodySchema>;
export type ArchiveMerchantBody = z.infer<typeof archiveMerchantBodySchema>;

// Schemas completos das rotas (validação + Swagger)
export const listMerchantsSchema = {
    tags: ['Merchants'],
    summary: 'Lista os estabelecimentos do usuário com auto-sugestão de categoria/subcategoria',
    security: [{ bearerAuth: [] }],
    querystring: listMerchantsQuerySchema,
    response: {
        200: z.object({ merchants: z.array(merchantResponseSchema) }),
        401: errorResponseSchema,
    },
};

export const getMerchantByIdSchema = {
    tags: ['Merchants'],
    summary: 'Retorna um estabelecimento específico e sua subcategoria padrão',
    security: [{ bearerAuth: [] }],
    params: merchantParamsSchema,
    response: {
        200: z.object({ merchant: merchantResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createMerchantSchema = {
    tags: ['Merchants'],
    summary: 'Cadastra um novo estabelecimento (com subcategoria padrão opcional)',
    security: [{ bearerAuth: [] }],
    body: createMerchantBodySchema,
    response: {
        201: z.object({ merchant: merchantResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const updateMerchantSchema = {
    tags: ['Merchants'],
    summary: 'Atualiza nome ou subcategoria padrão de um estabelecimento',
    security: [{ bearerAuth: [] }],
    params: merchantParamsSchema,
    body: updateMerchantBodySchema,
    response: {
        200: z.object({ merchant: merchantResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const archiveMerchantSchema = {
    tags: ['Merchants'],
    summary: 'Arquiva ou reativa um estabelecimento sem apagar seu histórico',
    security: [{ bearerAuth: [] }],
    params: merchantParamsSchema,
    body: archiveMerchantBodySchema,
    response: {
        200: z.object({ merchant: merchantResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};