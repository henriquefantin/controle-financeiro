import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../config/prisma.js';
import type {
    ArchiveBody,
    CategoryIdParams,
    CategoryParams,
    CreateCategoryBody,
    CreateSubcategoryBody,
    ListCategoriesQuery,
    SubcategoryParams,
    UpdateCategoryBody,
    UpdateSubcategoryBody,
} from '../middlewares/categoryValidation.js';

const subcategorySelect = {
    id: true,
    categoryId: true,
    name: true,
    isArchived: true,
} as const;

const categoryBaseSelect = {
    id: true,
    name: true,
    type: true,
    color: true,
    icon: true,
    isArchived: true,
} as const;

const categoryWithAllSubcategoriesSelect = {
    ...categoryBaseSelect,
    subcategories: {
        select: subcategorySelect,
        orderBy: [{ isArchived: 'asc' as const }, { name: 'asc' as const }],
    },
};

// ==================== CATEGORIAS ====================

export async function listCategories(
    request: FastifyRequest<{ Querystring: ListCategoriesQuery; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const includeArchived = request.query.includeArchived === 'true';
    const { type } = request.query;

    const categories = await prisma.category.findMany({
        where: {
            userId,
            ...(includeArchived ? {} : { isArchived: false }),
            ...(type ? { type } : {}),
        },
        select: {
            ...categoryBaseSelect,
            subcategories: {
                where: includeArchived ? {} : { isArchived: false },
                select: subcategorySelect,
                orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
            },
        },
        orderBy: [{ isArchived: 'asc' }, { type: 'asc' }, { name: 'asc' }],
    });

    return reply.status(200).send({ categories });
}

export async function getCategoryById(
    request: FastifyRequest<{ Params: CategoryParams; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;

    const category = await prisma.category.findFirst({
        where: { id, userId },
        select: categoryWithAllSubcategoriesSelect,
    });

    if (!category) {
        return reply.status(404).send({
            message: 'Categoria não encontrada.',
        });
    }

    return reply.status(200).send({ category });
}

export async function createCategory(
    request: FastifyRequest<{ Body: CreateCategoryBody; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const { name, type, color, icon } = request.body;

    const existingCategory = await prisma.category.findFirst({
        where: {
            userId,
            type,
            name: { equals: name, mode: 'insensitive' },
        },
    });

    if (existingCategory) {
        return reply.status(409).send({
            message: 'Já existe uma categoria cadastrada com este nome para este tipo.',
        });
    }

    const category = await prisma.category.create({
        data: {
            userId,
            name,
            type,
            color,
            icon: icon ?? null,
        },
        select: categoryWithAllSubcategoriesSelect,
    });

    return reply.status(201).send({ category });
}

export async function updateCategory(
    request: FastifyRequest<{ Params: CategoryParams; Body: UpdateCategoryBody; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const { name, color, icon } = request.body;

    const existingCategory = await prisma.category.findFirst({
        where: { id, userId },
    });

    if (!existingCategory) {
        return reply.status(404).send({
            message: 'Categoria não encontrada.',
        });
    }

    if (name !== undefined) {
        const duplicateName = await prisma.category.findFirst({
            where: {
                userId,
                type: existingCategory.type,
                id: { not: id },
                name: { equals: name, mode: 'insensitive' },
            },
        });

        if (duplicateName) {
            return reply.status(409).send({
                message: 'Já existe outra categoria cadastrada com este nome para este tipo.',
            });
        }
    }

    const category = await prisma.category.update({
        where: { id },
        data: {
            ...(name !== undefined && { name }),
            ...(color !== undefined && { color }),
            ...(icon !== undefined && { icon }),
        },
        select: categoryWithAllSubcategoriesSelect,
    });

    return reply.status(200).send({ category });
}

export async function archiveCategory(
    request: FastifyRequest<{ Params: CategoryParams; Body: ArchiveBody; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const { isArchived } = request.body;

    const existingCategory = await prisma.category.findFirst({
        where: { id, userId },
    });

    if (!existingCategory) {
        return reply.status(404).send({
            message: 'Categoria não encontrada.',
        });
    }

    const category = await prisma.category.update({
        where: { id },
        data: { isArchived },
        select: categoryWithAllSubcategoriesSelect,
    });

    return reply.status(200).send({ category });
}

// ==================== SUBCATEGORIAS ====================

export async function createSubcategory(
    request: FastifyRequest<{
        Params: CategoryIdParams;
        Body: CreateSubcategoryBody;
    }>,
    reply: FastifyReply,
) {
    const { categoryId } = request.params;
    const userId = request.user.sub;
    const { name } = request.body;

    const parentCategory = await prisma.category.findFirst({
        where: { id: categoryId, userId },
    });

    if (!parentCategory) {
        return reply.status(404).send({
            message: 'Categoria não encontrada.',
        });
    }

    if (parentCategory.isArchived) {
        return reply.status(400).send({
            message: 'Não é possível adicionar subcategorias a uma categoria arquivada.',
        });
    }

    const existingSubcategory = await prisma.subcategory.findFirst({
        where: {
            categoryId,
            name: { equals: name, mode: 'insensitive' },
        },
    });

    if (existingSubcategory) {
        return reply.status(409).send({
            message: 'Já existe uma subcategoria com este nome nesta categoria.',
        });
    }

    const subcategory = await prisma.subcategory.create({
        data: {
            userId,
            categoryId,
            name,
        },
        select: subcategorySelect,
    });

    return reply.status(201).send({ subcategory });
}

export async function updateSubcategory(
    request: FastifyRequest<{
        Params: SubcategoryParams;
        Body: UpdateSubcategoryBody;
    }>,
    reply: FastifyReply,
) {
    const { categoryId, subcategoryId } = request.params;
    const userId = request.user.sub;
    const { name } = request.body;

    const existingSubcategory = await prisma.subcategory.findFirst({
        where: {
            id: subcategoryId,
            categoryId,
            userId,
        },
    });

    if (!existingSubcategory) {
        return reply.status(404).send({
            message: 'Subcategoria não encontrada.',
        });
    }

    const duplicateName = await prisma.subcategory.findFirst({
        where: {
            categoryId,
            id: { not: subcategoryId },
            name: { equals: name, mode: 'insensitive' },
        },
    });

    if (duplicateName) {
        return reply.status(409).send({
            message: 'Já existe outra subcategoria com este nome nesta categoria.',
        });
    }

    const subcategory = await prisma.subcategory.update({
        where: { id: subcategoryId },
        data: { name },
        select: subcategorySelect,
    });

    return reply.status(200).send({ subcategory });
}

export async function archiveSubcategory(
    request: FastifyRequest<{
        Params: SubcategoryParams;
        Body: ArchiveBody;
    }>,
    reply: FastifyReply,
) {
    const { categoryId, subcategoryId } = request.params;
    const userId = request.user.sub;
    const { isArchived } = request.body;

    const existingSubcategory = await prisma.subcategory.findFirst({
        where: {
            id: subcategoryId,
            categoryId,
            userId,
        },
    });

    if (!existingSubcategory) {
        return reply.status(404).send({
            message: 'Subcategoria não encontrada.',
        });
    }

    const subcategory = await prisma.subcategory.update({
        where: { id: subcategoryId },
        data: { isArchived },
        select: subcategorySelect,
    });

    return reply.status(200).send({ subcategory });
}