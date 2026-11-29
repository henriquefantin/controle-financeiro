import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../config/prisma.js';
import type {
    ArchiveMerchantBody,
    CreateMerchantBody,
    ListMerchantsQuery,
    MerchantParams,
    UpdateMerchantBody,
} from '../middlewares/merchantValidation.js';

const merchantSelect = {
    id: true,
    name: true,
    defaultSubcategoryId: true,
    isArchived: true,
    defaultSubcategory: {
        select: {
            id: true,
            name: true,
            isArchived: true,
            category: {
                select: {
                    id: true,
                    name: true,
                    type: true,
                    color: true,
                    icon: true,
                    isArchived: true,
                },
            },
        },
    },
} as const;

async function validateDefaultSubcategory(
    userId: string,
    subcategoryId: string,
): Promise<{ status: 400 | 404; message: string; } | null> {
    const subcategory = await prisma.subcategory.findFirst({
        where: { id: subcategoryId, userId },
        select: {
            isArchived: true,
            category: {
                select: { isArchived: true },
            },
        },
    });

    if (!subcategory) {
        return {
            status: 404,
            message: 'Subcategoria padrão não encontrada.',
        };
    }

    if (subcategory.isArchived || subcategory.category.isArchived) {
        return {
            status: 400,
            message:
                'Não é possível vincular uma subcategoria ou categoria arquivada como padrão.',
        };
    }

    return null;
}

export async function listMerchants(
    request: FastifyRequest<{ Querystring: ListMerchantsQuery; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const includeArchived = request.query.includeArchived === 'true';
    const search = request.query.search || undefined;
    const { defaultSubcategoryId } = request.query;

    const merchants = await prisma.merchant.findMany({
        where: {
            userId,
            ...(includeArchived ? {} : { isArchived: false }),
            ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
            ...(defaultSubcategoryId ? { defaultSubcategoryId } : {}),
        },
        select: merchantSelect,
        orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    });

    return reply.status(200).send({ merchants });
}

export async function getMerchantById(
    request: FastifyRequest<{ Params: MerchantParams; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;

    const merchant = await prisma.merchant.findFirst({
        where: { id, userId },
        select: merchantSelect,
    });

    if (!merchant) {
        return reply.status(404).send({
            message: 'Estabelecimento não encontrado.',
        });
    }

    return reply.status(200).send({ merchant });
}

export async function createMerchant(
    request: FastifyRequest<{ Body: CreateMerchantBody; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const { name, defaultSubcategoryId } = request.body;

    const existingMerchant = await prisma.merchant.findFirst({
        where: {
            userId,
            name: { equals: name, mode: 'insensitive' },
        },
    });

    if (existingMerchant) {
        return reply.status(409).send({
            message: 'Já existe um estabelecimento cadastrado com este nome.',
        });
    }

    if (defaultSubcategoryId) {
        const validationError = await validateDefaultSubcategory(
            userId,
            defaultSubcategoryId,
        );

        if (validationError) {
            return reply
                .status(validationError.status)
                .send({ message: validationError.message });
        }
    }

    const merchant = await prisma.merchant.create({
        data: {
            userId,
            name,
            defaultSubcategoryId: defaultSubcategoryId ?? null,
        },
        select: merchantSelect,
    });

    return reply.status(201).send({ merchant });
}

export async function updateMerchant(
    request: FastifyRequest<{ Params: MerchantParams; Body: UpdateMerchantBody; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const { name, defaultSubcategoryId } = request.body;

    const existingMerchant = await prisma.merchant.findFirst({
        where: { id, userId },
    });

    if (!existingMerchant) {
        return reply.status(404).send({
            message: 'Estabelecimento não encontrado.',
        });
    }

    if (name !== undefined) {
        const duplicateName = await prisma.merchant.findFirst({
            where: {
                userId,
                id: { not: id },
                name: { equals: name, mode: 'insensitive' },
            },
        });

        if (duplicateName) {
            return reply.status(409).send({
                message: 'Já existe outro estabelecimento cadastrado com este nome.',
            });
        }
    }

    if (defaultSubcategoryId !== undefined && defaultSubcategoryId !== null) {
        const validationError = await validateDefaultSubcategory(
            userId,
            defaultSubcategoryId,
        );

        if (validationError) {
            return reply
                .status(validationError.status)
                .send({ message: validationError.message });
        }
    }

    const merchant = await prisma.merchant.update({
        where: { id },
        data: {
            ...(name !== undefined && { name }),
            ...(defaultSubcategoryId !== undefined && { defaultSubcategoryId }),
        },
        select: merchantSelect,
    });

    return reply.status(200).send({ merchant });
}

export async function archiveMerchant(
    request: FastifyRequest<{
        Params: MerchantParams;
        Body: ArchiveMerchantBody;
    }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const { isArchived } = request.body;

    const existingMerchant = await prisma.merchant.findFirst({
        where: { id, userId },
    });

    if (!existingMerchant) {
        return reply.status(404).send({
            message: 'Estabelecimento não encontrado.',
        });
    }

    const merchant = await prisma.merchant.update({
        where: { id },
        data: { isArchived },
        select: merchantSelect,
    });

    return reply.status(200).send({ merchant });
}