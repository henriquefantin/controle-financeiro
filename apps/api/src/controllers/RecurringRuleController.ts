import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    CreateRecurringRuleBody,
    GenerateRecurringBody,
    ListRecurringAlertsQuery,
    ListRecurringRulesQuery,
    RecurringRuleParams,
    UpdateRecurringRuleBody,
    UpdateRecurringRuleStatusBody,
} from '../middlewares/recurringRuleValidation.js';
import {
    createRecurringRuleService,
    deleteRecurringRuleService,
    generateRecurringTransactionsService,
    getRecurringRuleByIdService,
    listRecurringAlertsService,
    listRecurringRulesService,
    updateRecurringRuleService,
    updateRecurringRuleStatusService,
} from '../services/RecurringRuleService.js';

export async function listRecurringRules(
    request: FastifyRequest<{ Querystring: ListRecurringRulesQuery; }>,
    reply: FastifyReply,
) {
    const result = await listRecurringRulesService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function listRecurringAlerts(
    request: FastifyRequest<{ Querystring: ListRecurringAlertsQuery; }>,
    reply: FastifyReply,
) {
    const result = await listRecurringAlertsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function getRecurringRuleById(
    request: FastifyRequest<{ Params: RecurringRuleParams; }>,
    reply: FastifyReply,
) {
    const recurringRule = await getRecurringRuleByIdService(
        request.user.sub,
        request.params.id,
    );
    return reply.status(200).send({ recurringRule });
}

export async function createRecurringRule(
    request: FastifyRequest<{ Body: CreateRecurringRuleBody; }>,
    reply: FastifyReply,
) {
    const recurringRule = await createRecurringRuleService(
        request.user.sub,
        request.body,
    );
    return reply.status(201).send({ recurringRule });
}

export async function updateRecurringRule(
    request: FastifyRequest<{
        Params: RecurringRuleParams;
        Body: UpdateRecurringRuleBody;
    }>,
    reply: FastifyReply,
) {
    const recurringRule = await updateRecurringRuleService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ recurringRule });
}

export async function updateRecurringRuleStatus(
    request: FastifyRequest<{
        Params: RecurringRuleParams;
        Body: UpdateRecurringRuleStatusBody;
    }>,
    reply: FastifyReply,
) {
    const recurringRule = await updateRecurringRuleStatusService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ recurringRule });
}

export async function deleteRecurringRule(
    request: FastifyRequest<{ Params: RecurringRuleParams; }>,
    reply: FastifyReply,
) {
    await deleteRecurringRuleService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Regra de recorrência removida com sucesso.',
    });
}

export async function generateRecurringTransactions(
    request: FastifyRequest<{ Body: GenerateRecurringBody; }>,
    reply: FastifyReply,
) {
    const result = await generateRecurringTransactionsService(
        request.user.sub,
        request.body,
    );
    return reply.status(200).send(result);
}