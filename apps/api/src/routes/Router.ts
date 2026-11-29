import type { FastifyInstance } from 'fastify';
import { authRoutes } from './AuthRoutes.js';
import { accountRoutes } from './AccountRoutes.js';
import { categoryRoutes } from './CategoryRoutes.js';
import { installmentGroupRoutes } from './InstallmentGroupRoutes.js';
import { invoiceRoutes } from './InvoiceRoutes.js';
import { merchantRoutes } from './MerchantRoutes.js';
import { transactionRoutes } from './TransactionRoutes.js';
import { splitRoutes } from './SplitRoutes.js';
import { recurringRuleRoutes } from './RecurringRuleRoutes.js';
import { budgetRoutes } from './BudgetRoutes.js';
import { dashboardRoutes } from './DashboardRoutes.js';
import { householdRoutes } from './HouseholdRoutes.js';

export async function router(app: FastifyInstance) {
    app.get('/health', async () => {
        return { status: 'ok' };
    });

    app.register(authRoutes, { prefix: '/auth' });
    app.register(accountRoutes, { prefix: '/accounts' });
    app.register(categoryRoutes, { prefix: '/caregories' });
    app.register(merchantRoutes, { prefix: '/merchants' });
    app.register(transactionRoutes, { prefix: '/transactions' });
    app.register(installmentGroupRoutes, { prefix: '/installment-groups' });
    app.register(invoiceRoutes, { prefix: '/invoices' });
    app.register(splitRoutes, { prefix: '/splits' });
    app.register(recurringRuleRoutes, { prefix: '/recurring-rules' });
    app.register(budgetRoutes, { prefix: '/budgets' });
    app.register(dashboardRoutes, { prefix: '/dashboard' });
    app.register(householdRoutes, { prefix: '/household' });
}