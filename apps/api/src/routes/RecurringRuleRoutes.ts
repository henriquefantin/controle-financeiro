import type { FastifyInstance } from 'fastify';
import {
    createRecurringRule,
    deleteRecurringRule,
    generateRecurringTransactions,
    getRecurringRuleById,
    listRecurringAlerts,
    listRecurringRules,
    updateRecurringRule,
    updateRecurringRuleStatus,
} from '../controllers/RecurringRuleController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    createRecurringRuleSchema,
    deleteRecurringRuleSchema,
    generateRecurringSchema,
    getRecurringRuleByIdSchema,
    listRecurringAlertsSchema,
    listRecurringRulesSchema,
    updateRecurringRuleSchema,
    updateRecurringRuleStatusSchema,
} from '../middlewares/recurringRuleValidation.js';

export async function recurringRuleRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listRecurringRulesSchema }, listRecurringRules);
    app.get('/alerts',{ schema: listRecurringAlertsSchema },listRecurringAlerts);
    app.post('/generate',{ schema: generateRecurringSchema },generateRecurringTransactions);
    app.get('/:id',{ schema: getRecurringRuleByIdSchema },getRecurringRuleById);
    app.post('/', { schema: createRecurringRuleSchema }, createRecurringRule);
    app.put('/:id', { schema: updateRecurringRuleSchema }, updateRecurringRule);
    app.patch('/:id/status', { schema: updateRecurringRuleStatusSchema }, updateRecurringRuleStatus);
    app.delete('/:id', { schema: deleteRecurringRuleSchema }, deleteRecurringRule);
}