import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    CreateInstallmentGroupSplitsBody,
    CreateSplitBody,
    ListSplitsQuery,
    SplitInstallmentGroupParams,
    SplitParams,
    UpdateSplitBody,
    UpdateSplitStatusBody,
} from '../middlewares/splitValidation.js';
import {
    createInstallmentGroupSplitsService,
    createSplitService,
    deleteSplitService,
    getSplitByIdService,
    listSplitsService,
    updateSplitService,
    updateSplitStatusService,
} from '../services/SplitService.js';

export async function listSplits(
    request: FastifyRequest<{ Querystring: ListSplitsQuery; }>,
    reply: FastifyReply,
) {
    const result = await listSplitsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function getSplitById(
    request: FastifyRequest<{ Params: SplitParams; }>,
    reply: FastifyReply,
) {
    const split = await getSplitByIdService(request.user.sub, request.params.id);
    return reply.status(200).send({ split });
}

export async function createSplit(
    request: FastifyRequest<{ Body: CreateSplitBody; }>,
    reply: FastifyReply,
) {
    const split = await createSplitService(request.user.sub, request.body);
    return reply.status(201).send({ split });
}

export async function createInstallmentGroupSplits(
    request: FastifyRequest<{
        Params: SplitInstallmentGroupParams;
        Body: CreateInstallmentGroupSplitsBody;
    }>,
    reply: FastifyReply,
) {
    const result = await createInstallmentGroupSplitsService(
        request.user.sub,
        request.params.groupId,
        request.body,
    );
    return reply.status(201).send(result);
}

export async function updateSplit(
    request: FastifyRequest<{
        Params: SplitParams;
        Body: UpdateSplitBody;
    }>,
    reply: FastifyReply,
) {
    const split = await updateSplitService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ split });
}

export async function updateSplitStatus(
    request: FastifyRequest<{
        Params: SplitParams;
        Body: UpdateSplitStatusBody;
    }>,
    reply: FastifyReply,
) {
    const split = await updateSplitStatusService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ split });
}

export async function deleteSplit(
    request: FastifyRequest<{ Params: SplitParams; }>,
    reply: FastifyReply,
) {
    await deleteSplitService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Rateio removido com sucesso.',
    });
}