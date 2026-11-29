import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../config/prisma.js';
import type {
    AccountParams,
    ArchiveAccountBody,
    CreateAccountBody,
    ListAccountsQuery,
    UpdateAccountBody,
} from '../middlewares/accountValidation.js';

const accountSelect = {
    id: true,
    name: true,
    type: true,
    closingDay: true,
    dueDay: true,
    creditLimitCents: true,
    initialBalanceCents: true,
    isArchived: true,
} as const;

export async function listAccounts(
    request: FastifyRequest<{ Querystring: ListAccountsQuery; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const includeArchived = request.query.includeArchived === 'true';
    const { type } = request.query;

    const accounts = await prisma.account.findMany({
        where: {
            userId,
            ...(includeArchived ? {} : { isArchived: false }),
            ...(type ? { type } : {}),
        },
        select: accountSelect,
        orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    });

    return reply.status(200).send({ accounts });
}

export async function getAccountById(
    request: FastifyRequest<{ Params: AccountParams; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;

    const account = await prisma.account.findFirst({
        where: { id, userId },
        select: accountSelect,
    });

    if (!account) {
        return reply.status(404).send({
            message: 'Conta não encontrada.',
        });
    }

    return reply.status(200).send({ account });
}

export async function createAccount(
    request: FastifyRequest<{ Body: CreateAccountBody; }>,
    reply: FastifyReply,
) {
    const userId = request.user.sub;
    const {
        name,
        type,
        closingDay,
        dueDay,
        creditLimitCents,
        initialBalanceCents,
    } = request.body;

    const existingAccount = await prisma.account.findFirst({
        where: {
            userId,
            name: { equals: name, mode: 'insensitive' },
        },
    });

    if (existingAccount) {
        return reply.status(409).send({
            message: 'Já existe uma conta cadastrada com este nome.',
        });
    }

    const isCreditCard = type === 'CREDIT_CARD';

    const account = await prisma.account.create({
        data: {
            userId,
            name,
            type,
            closingDay: isCreditCard ? (closingDay ?? null) : null,
            dueDay: isCreditCard ? (dueDay ?? null) : null,
            creditLimitCents: isCreditCard ? (creditLimitCents ?? null) : null,
            initialBalanceCents: isCreditCard ? 0 : initialBalanceCents,
        },
        select: accountSelect,
    });

    return reply.status(201).send({ account });
}

export async function updateAccount(
    request: FastifyRequest<{ Params: AccountParams; Body: UpdateAccountBody; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const {
        name,
        closingDay,
        dueDay,
        creditLimitCents,
        initialBalanceCents,
    } = request.body;

    const existingAccount = await prisma.account.findFirst({
        where: { id, userId },
    });

    if (!existingAccount) {
        return reply.status(404).send({
            message: 'Conta não encontrada.',
        });
    }

    if (existingAccount.type !== 'CREDIT_CARD') {
        if (
            closingDay !== undefined ||
            dueDay !== undefined ||
            creditLimitCents !== undefined
        ) {
            return reply.status(400).send({
                message: 'Fechamento, vencimento e limite são permitidos apenas para cartões de crédito.',
            });
        }
    } else if (initialBalanceCents !== undefined) {
        return reply.status(400).send({
            message: 'Cartões de crédito não utilizam saldo inicial.',
        });
    }

    if (name !== undefined) {
        const duplicateName = await prisma.account.findFirst({
            where: {
                userId,
                id: { not: id },
                name: { equals: name, mode: 'insensitive' },
            },
        });

        if (duplicateName) {
            return reply.status(409).send({
                message: 'Já existe outra conta cadastrada com este nome.',
            });
        }
    }

    const account = await prisma.account.update({
        where: { id },
        data: {
            ...(name !== undefined && { name }),
            ...(closingDay !== undefined && { closingDay }),
            ...(dueDay !== undefined && { dueDay }),
            ...(creditLimitCents !== undefined && { creditLimitCents }),
            ...(initialBalanceCents !== undefined && { initialBalanceCents }),
        },
        select: accountSelect,
    });

    return reply.status(200).send({ account });
}

export async function archiveAccount(
    request: FastifyRequest<{ Params: AccountParams; Body: ArchiveAccountBody; }>,
    reply: FastifyReply,
) {
    const { id } = request.params;
    const userId = request.user.sub;
    const { isArchived } = request.body;

    const existingAccount = await prisma.account.findFirst({
        where: { id, userId },
    });

    if (!existingAccount) {
        return reply.status(404).send({
            message: 'Conta não encontrada.',
        });
    }

    const account = await prisma.account.update({
        where: { id },
        data: { isArchived },
        select: accountSelect,
    });

    return reply.status(200).send({ account });
}