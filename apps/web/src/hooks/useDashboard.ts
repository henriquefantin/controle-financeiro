import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
    getDashboardForecast,
    getDashboardSummary,
} from '@/services/dashboardService';
import type { DashboardForecastParams } from '@/types/dashboard';

export function useDashboardSummary(year: number, month: number) {
    return useQuery({
        queryKey: ['dashboard', 'summary', year, month],
        queryFn: () => getDashboardSummary(year, month),
        placeholderData: keepPreviousData,
    });
}

export function useDashboardForecast(params: DashboardForecastParams) {
    const months = params.months ?? 6;
    const includeVariableRecurring = params.includeVariableRecurring ?? true;

    return useQuery({
        queryKey: [
            'dashboard',
            'forecast',
            params.startMonth,
            months,
            includeVariableRecurring,
        ],
        queryFn: () =>
            getDashboardForecast({
                startMonth: params.startMonth,
                months,
                includeVariableRecurring,
            }),
    });
}