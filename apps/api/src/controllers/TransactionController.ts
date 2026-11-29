import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    CreateTransactionBody,
    DeleteInstallmentGroupQuery,
    InstallmentGroupParams,
    ListTransactionsQuery,
    TransactionParams,
    UpdateInstallmentGroupBody,
    UpdateTransactionBody,
    UpdateTransactionStatusBody,
} from '../middlewares/transactionValidation.js';
import {
    createTransactionService,
    deleteInstallmentGroupService,
    deleteTransactionService,
    getInstallmentGroupByIdService,
    getTransactionByIdService,
    listTransactionsService,
    updateInstallmentGroupService,
    updateTransactionService,
    updateTransactionStatusService,
} from '../services/TransactionService.js';

export async function listTransactions(
    request: FastifyRequest<{ Querystring: ListTransactionsQuery; }>,
    reply: FastifyReply,
) {
    const result = await listTransactionsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function getTransactionById(
    request: FastifyRequest<{ Params: TransactionParams; }>,
    reply: FastifyReply,
) {
    const transaction = await getTransactionByIdService(
        request.user.sub,
        request.params.id,
    );
    return reply.status(200).send({ transaction });
}

export async function createTransaction(
    request: FastifyRequest<{ Body: CreateTransactionBody; }>,
    reply: FastifyReply,
) {
    const result = await createTransactionService(request.user.sub, request.body);
    return reply.status(201).send(result);
}

export async function updateTransaction(
    request: FastifyRequest<{
        Params: TransactionParams;
        Body: UpdateTransactionBody;
    }>,
    reply: FastifyReply,
) {
    const transaction = await updateTransactionService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ transaction });
}

export async function updateTransactionStatus(
    request: FastifyRequest<{
        Params: TransactionParams;
        Body: UpdateTransactionStatusBody;
    }>,
    reply: FastifyReply,
) {
    const transaction = await updateTransactionStatusService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ transaction });
}

export async function deleteTransaction(
    request: FastifyRequest<{ Params: TransactionParams; }>,
    reply: FastifyReply,
) {
    await deleteTransactionService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Lançamento removido com sucesso.',
    });
}

// ==================== INSTALLMENT GROUPS ====================

export async function getInstallmentGroupById(
    request: FastifyRequest<{ Params: InstallmentGroupParams; }>,
    reply: FastifyReply,
) {
    const result = await getInstallmentGroupByIdService(
        request.user.sub,
        request.params.id,
    );
    return reply.status(200).send(result);
}

export async function updateInstallmentGroup(
    request: FastifyRequest<{
        Params: InstallmentGroupParams;
        Body: UpdateInstallmentGroupBody;
    }>,
    reply: FastifyReply,
) {
    const result = await updateInstallmentGroupService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send(result);
}

export async function deleteInstallmentGroup(
    request: FastifyRequest<{
        Params: InstallmentGroupParams;
        Querystring: DeleteInstallmentGroupQuery;
    }>,
    reply: FastifyReply,
) {
    const result = await deleteInstallmentGroupService(
        request.user.sub,
        request.params.id,
        request.query,
    );
    return reply.status(200).send(result);
}