import { api } from '@/lib/api';
import type {
    DashboardForecastParams,
    DashboardForecastResponse,
    DashboardSummaryResponse,
} from '@/types/dashboard';

export async function getDashboardSummary(year: number, month: number) {
    const { data } = await api.get<DashboardSummaryResponse>(
        '/dashboard/summary',
        {
            params: { year, month },
        },
    );
    return data;
}

export async function getDashboardForecast(params: DashboardForecastParams) {
    const { data } = await api.get<DashboardForecastResponse>(
        '/dashboard/forecast',
        {
            params: {
                months: params.months ?? 6,
                startMonth: params.startMonth,
                includeVariableRecurring: params.includeVariableRecurring ?? true,
            },
        },
    );
    return data;
}