import type { FastifyInstance } from 'fastify';
import {
    copyBudgetsMonth,
    deleteBudget,
    listBudgets,
    upsertBudget,
} from '../controllers/BudgetController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    copyBudgetsMonthSchema,
    deleteBudgetSchema,
    listBudgetsSchema,
    upsertBudgetSchema,
} from '../middlewares/budgetValidation.js';

export async function budgetRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listBudgetsSchema }, listBudgets);
    app.put('/', { schema: upsertBudgetSchema }, upsertBudget);
    app.post('/copy-month', { schema: copyBudgetsMonthSchema }, copyBudgetsMonth);
    app.delete('/:id', { schema: deleteBudgetSchema }, deleteBudget);
}