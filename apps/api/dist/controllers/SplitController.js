import { createInstallmentGroupSplitsService, createSplitService, deleteSplitService, getSplitByIdService, listSplitsService, updateSplitService, updateSplitStatusService, } from '../services/SplitService.js';
export async function listSplits(request, reply) {
    const result = await listSplitsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function getSplitById(request, reply) {
    const split = await getSplitByIdService(request.user.sub, request.params.id);
    return reply.status(200).send({ split });
}
export async function createSplit(request, reply) {
    const split = await createSplitService(request.user.sub, request.body);
    return reply.status(201).send({ split });
}
export async function createInstallmentGroupSplits(request, reply) {
    const result = await createInstallmentGroupSplitsService(request.user.sub, request.params.groupId, request.body);
    return reply.status(201).send(result);
}
export async function updateSplit(request, reply) {
    const split = await updateSplitService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ split });
}
export async function updateSplitStatus(request, reply) {
    const split = await updateSplitStatusService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ split });
}
export async function deleteSplit(request, reply) {
    await deleteSplitService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Rateio removido com sucesso.',
    });
}
//# sourceMappingURL=SplitController.js.map