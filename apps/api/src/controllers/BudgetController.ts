import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    BudgetParams,
    CopyBudgetsMonthBody,
    ListBudgetsQuery,
    UpsertBudgetBody,
} from '../middlewares/budgetValidation.js';
import {
    copyBudgetsMonthService,
    deleteBudgetService,
    listBudgetsService,
    upsertBudgetService,
} from '../services/BudgetService.js';

export async function listBudgets(
    request: FastifyRequest<{ Querystring: ListBudgetsQuery; }>,
    reply: FastifyReply,
) {
    const result = await listBudgetsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function upsertBudget(
    request: FastifyRequest<{ Body: UpsertBudgetBody; }>,
    reply: FastifyReply,
) {
    const result = await upsertBudgetService(request.user.sub, request.body);
    return reply.status(result.created ? 201 : 200).send(result);
}

export async function copyBudgetsMonth(
    request: FastifyRequest<{ Body: CopyBudgetsMonthBody; }>,
    reply: FastifyReply,
) {
    const result = await copyBudgetsMonthService(request.user.sub, request.body);
    return reply.status(200).send(result);
}

export async function deleteBudget(
    request: FastifyRequest<{ Params: BudgetParams; }>,
    reply: FastifyReply,
) {
    await deleteBudgetService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Orçamento removido com sucesso.',
    });
}