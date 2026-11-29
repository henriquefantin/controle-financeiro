import { createTransactionService, deleteInstallmentGroupService, deleteTransactionService, getInstallmentGroupByIdService, getTransactionByIdService, listTransactionsService, updateInstallmentGroupService, updateTransactionService, updateTransactionStatusService, } from '../services/TransactionService.js';
export async function listTransactions(request, reply) {
    const result = await listTransactionsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function getTransactionById(request, reply) {
    const transaction = await getTransactionByIdService(request.user.sub, request.params.id);
    return reply.status(200).send({ transaction });
}
export async function createTransaction(request, reply) {
    const result = await createTransactionService(request.user.sub, request.body);
    return reply.status(201).send(result);
}
export async function updateTransaction(request, reply) {
    const transaction = await updateTransactionService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ transaction });
}
export async function updateTransactionStatus(request, reply) {
    const transaction = await updateTransactionStatusService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ transaction });
}
export async function deleteTransaction(request, reply) {
    await deleteTransactionService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Lançamento removido com sucesso.',
    });
}
// ==================== INSTALLMENT GROUPS ====================
export async function getInstallmentGroupById(request, reply) {
    const result = await getInstallmentGroupByIdService(request.user.sub, request.params.id);
    return reply.status(200).send(result);
}
export async function updateInstallmentGroup(request, reply) {
    const result = await updateInstallmentGroupService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send(result);
}
export async function deleteInstallmentGroup(request, reply) {
    const result = await deleteInstallmentGroupService(request.user.sub, request.params.id, request.query);
    return reply.status(200).send(result);
}
//# sourceMappingURL=TransactionController.js.map