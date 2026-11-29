import { getDashboardForecastService, getDashboardSummaryService, } from '../services/DashboardService.js';
export async function getDashboardSummary(request, reply) {
    const result = await getDashboardSummaryService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function getDashboardForecast(request, reply) {
    const result = await getDashboardForecastService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
//# sourceMappingURL=DashboardController.js.map