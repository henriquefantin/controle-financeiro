import { copyBudgetsMonthService, deleteBudgetService, listBudgetsService, upsertBudgetService, } from '../services/BudgetService.js';
export async function listBudgets(request, reply) {
    const result = await listBudgetsService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function upsertBudget(request, reply) {
    const result = await upsertBudgetService(request.user.sub, request.body);
    return reply.status(result.created ? 201 : 200).send(result);
}
export async function copyBudgetsMonth(request, reply) {
    const result = await copyBudgetsMonthService(request.user.sub, request.body);
    return reply.status(200).send(result);
}
export async function deleteBudget(request, reply) {
    await deleteBudgetService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Orçamento removido com sucesso.',
    });
}
//# sourceMappingURL=BudgetController.js.map