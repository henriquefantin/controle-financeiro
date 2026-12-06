import { api } from '@/lib/api';
import type {
    CopyBudgetsMonthPayload,
    CopyBudgetsMonthResponse,
    ListBudgetsParams,
    ListBudgetsResponse,
    UpsertBudgetPayload,
    UpsertBudgetResponse,
} from '@/types/budget';

function cleanQueryParams(params: ListBudgetsParams) {
    const cleaned: Record<string, string | number> = {};

    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'string' && value.trim() === '') continue;
        cleaned[key] = value;
    }

    return cleaned;
}

export async function listBudgets(params: ListBudgetsParams) {
    const { data } = await api.get<ListBudgetsResponse>('/budgets', {
        params: cleanQueryParams(params),
    });
    return data;
}

export async function upsertBudget(payload: UpsertBudgetPayload) {
    const { data } = await api.put<UpsertBudgetResponse>('/budgets', payload);
    return data;
}

export async function copyBudgetsMonth(payload: CopyBudgetsMonthPayload) {
    const { data } = await api.post<CopyBudgetsMonthResponse>(
        '/budgets/copy-month',
        payload,
    );
    return data;
}

export async function deleteBudget(id: string) {
    const { data } = await api.delete<{ message: string; }>(`/budgets/${id}`);
    return data;
}