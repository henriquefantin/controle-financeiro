import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    DashboardForecastQuery,
    DashboardSummaryQuery,
} from '../middlewares/dashboardValidation.js';
import {
    getDashboardForecastService,
    getDashboardSummaryService,
} from '../services/DashboardService.js';

export async function getDashboardSummary(
    request: FastifyRequest<{ Querystring: DashboardSummaryQuery; }>,
    reply: FastifyReply,
) {
    const result = await getDashboardSummaryService(
        request.user.sub,
        request.query,
    );
    return reply.status(200).send(result);
}

export async function getDashboardForecast(
    request: FastifyRequest<{ Querystring: DashboardForecastQuery; }>,
    reply: FastifyReply,
) {
    const result = await getDashboardForecastService(
        request.user.sub,
        request.query,
    );
    return reply.status(200).send(result);
}