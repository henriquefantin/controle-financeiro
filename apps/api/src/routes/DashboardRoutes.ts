import type { FastifyInstance } from 'fastify';
import {
    getDashboardForecast,
    getDashboardSummary,
} from '../controllers/DashboardController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    getDashboardForecastSchema,
    getDashboardSummarySchema,
} from '../middlewares/dashboardValidation.js';

export async function dashboardRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/summary', { schema: getDashboardSummarySchema }, getDashboardSummary);
    app.get('/forecast', { schema: getDashboardForecastSchema }, getDashboardForecast);
}