import { createRecurringRuleService, deleteRecurringRuleService, generateRecurringTransactionsService, getRecurringRuleByIdService, listRecurringAlertsService, listRecurringRulesService, updateRecurringRuleService, updateRecurringRuleStatusService, } from '../services/RecurringRuleService.js';
export async function listRecurringRules(request, reply) {
    const result = await listRecurringRulesService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function listRecurringAlerts(request, reply) {
    const result = await listRecurringAlertsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function getRecurringRuleById(request, reply) {
    const recurringRule = await getRecurringRuleByIdService(request.user.sub, request.params.id);
    return reply.status(200).send({ recurringRule });
}
export async function createRecurringRule(request, reply) {
    const recurringRule = await createRecurringRuleService(request.user.sub, request.body);
    return reply.status(201).send({ recurringRule });
}
export async function updateRecurringRule(request, reply) {
    const recurringRule = await updateRecurringRuleService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ recurringRule });
}
export async function updateRecurringRuleStatus(request, reply) {
    const recurringRule = await updateRecurringRuleStatusService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ recurringRule });
}
export async function deleteRecurringRule(request, reply) {
    await deleteRecurringRuleService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Regra de recorrência removida com sucesso.',
    });
}
export async function generateRecurringTransactions(request, reply) {
    const result = await generateRecurringTransactionsService(request.user.sub, request.body);
    return reply.status(200).send(result);
}
//# sourceMappingURL=RecurringRuleController.js.map