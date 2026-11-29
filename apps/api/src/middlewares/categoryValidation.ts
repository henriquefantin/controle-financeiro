import { z } from 'zod';

const hexColorRegex = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export const categoryTypeEnum = z.enum(['INCOME', 'EXPENSE']);

const subcategoryResponseSchema = z.object({
    id: z.string(),
    categoryId: z.string(),
    name: z.string(),
    isArchived: z.boolean(),
});

const categoryResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    type: categoryTypeEnum,
    color: z.string(),
    icon: z.string().nullable(),
    isArchived: z.boolean(),
    subcategories: z.array(subcategoryResponseSchema),
});

const errorResponseSchema = z.object({
    message: z.string(),
});

// Schemas de parâmetros e query
export const categoryParamsSchema = z.object({
    id: z.string().uuid('ID da categoria inválido.'),
});

export const categoryIdParamsSchema = z.object({
    categoryId: z.string().uuid('ID da categoria inválido.'),
});

export const subcategoryParamsSchema = z.object({
    categoryId: z.string().uuid('ID da categoria inválido.'),
    subcategoryId: z.string().uuid('ID da subcategoria inválido.'),
});

export const listCategoriesQuerySchema = z.object({
    includeArchived: z.enum(['true', 'false']).optional(),
    type: categoryTypeEnum.optional(),
});

// Schemas de body — Categorias
export const createCategoryBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome deve ter pelo menos 2 caracteres.')
        .max(60, 'Nome deve ter no máximo 60 caracteres.'),
    type: categoryTypeEnum,
    color: z
        .string()
        .trim()
        .regex(hexColorRegex, 'Cor deve estar no formato hexadecimal (ex: #10b981).')
        .default('#64748b'),
    icon: z
        .string()
        .trim()
        .min(1, 'Ícone não pode ser vazio.')
        .max(40, 'Ícone deve ter no máximo 40 caracteres.')
        .nullable()
        .optional(),
});

export const updateCategoryBodySchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Nome deve ter pelo menos 2 caracteres.')
            .max(60, 'Nome deve ter no máximo 60 caracteres.')
            .optional(),
        color: z
            .string()
            .trim()
            .regex(hexColorRegex, 'Cor deve estar no formato hexadecimal (ex: #10b981).')
            .optional(),
        icon: z
            .string()
            .trim()
            .min(1, 'Ícone não pode ser vazio.')
            .max(40, 'Ícone deve ter no máximo 40 caracteres.')
            .nullable()
            .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Informe ao menos um campo para atualização.',
    });

export const archiveBodySchema = z.object({
    isArchived: z.boolean(),
});

// Schemas de body — Subcategorias
export const createSubcategoryBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome deve ter pelo menos 2 caracteres.')
        .max(60, 'Nome deve ter no máximo 60 caracteres.'),
});

export const updateSubcategoryBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome deve ter pelo menos 2 caracteres.')
        .max(60, 'Nome deve ter no máximo 60 caracteres.'),
});

// Tipos extraídos para o Controller
export type CategoryParams = z.infer<typeof categoryParamsSchema>;
export type CategoryIdParams = z.infer<typeof categoryIdParamsSchema>;
export type SubcategoryParams = z.infer<typeof subcategoryParamsSchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>;
export type ArchiveBody = z.infer<typeof archiveBodySchema>;
export type CreateSubcategoryBody = z.infer<typeof createSubcategoryBodySchema>;
export type UpdateSubcategoryBody = z.infer<typeof updateSubcategoryBodySchema>;

// Schemas completos das rotas (validação + Swagger)

export const listCategoriesSchema = {
    tags: ['Categories'],
    summary: 'Lista as categorias do usuário com suas subcategorias aninhadas',
    security: [{ bearerAuth: [] }],
    querystring: listCategoriesQuerySchema,
    response: {
        200: z.object({ categories: z.array(categoryResponseSchema) }),
        401: errorResponseSchema,
    },
};

export const getCategoryByIdSchema = {
    tags: ['Categories'],
    summary: 'Retorna uma categoria específica com todas as suas subcategorias',
    security: [{ bearerAuth: [] }],
    params: categoryParamsSchema,
    response: {
        200: z.object({ category: categoryResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createCategorySchema = {
    tags: ['Categories'],
    summary: 'Cria uma nova categoria de receita ou despesa',
    security: [{ bearerAuth: [] }],
    body: createCategoryBodySchema,
    response: {
        201: z.object({ category: categoryResponseSchema }),
        401: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const updateCategorySchema = {
    tags: ['Categories'],
    summary: 'Atualiza nome, cor ou ícone de uma categoria existente',
    security: [{ bearerAuth: [] }],
    params: categoryParamsSchema,
    body: updateCategoryBodySchema,
    response: {
        200: z.object({ category: categoryResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const archiveCategorySchema = {
    tags: ['Categories'],
    summary: 'Arquiva ou reativa uma categoria sem apagar seu histórico',
    security: [{ bearerAuth: [] }],
    params: categoryParamsSchema,
    body: archiveBodySchema,
    response: {
        200: z.object({ category: categoryResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createSubcategorySchema = {
    tags: ['Categories'],
    summary: 'Cria uma nova subcategoria vinculada a uma categoria',
    security: [{ bearerAuth: [] }],
    params: categoryIdParamsSchema,
    body: createSubcategoryBodySchema,
    response: {
        201: z.object({ subcategory: subcategoryResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const updateSubcategorySchema = {
    tags: ['Categories'],
    summary: 'Renomeia uma subcategoria existente',
    security: [{ bearerAuth: [] }],
    params: subcategoryParamsSchema,
    body: updateSubcategoryBodySchema,
    response: {
        200: z.object({ subcategory: subcategoryResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const archiveSubcategorySchema = {
    tags: ['Categories'],
    summary: 'Arquiva ou reativa uma subcategoria sem apagar seu histórico',
    security: [{ bearerAuth: [] }],
    params: subcategoryParamsSchema,
    body: archiveBodySchema,
    response: {
        200: z.object({ subcategory: subcategoryResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};