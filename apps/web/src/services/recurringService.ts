import { api } from '@/lib/api';
import type {
    CreateRecurringRulePayload,
    GenerateRecurringPayload,
    GenerateRecurringResponse,
    ListRecurringAlertsParams,
    ListRecurringAlertsResponse,
    ListRecurringRulesParams,
    ListRecurringRulesResponse,
    RecurringRuleResponse,
    UpdateRecurringRulePayload,
    UpdateRecurringRuleStatusPayload,
} from '@/types/recurring';

export async function listRecurringRules(params?: ListRecurringRulesParams) {
    const trimmedSearch = params?.search?.trim();

    const { data } = await api.get<ListRecurringRulesResponse>(
        '/recurring-rules',
        {
            params: {
                ...(params?.isActive !== undefined && {
                    isActive: String(params.isActive),
                }),
                ...(params?.type && { type: params.type }),
                ...(params?.costNature && { costNature: params.costNature }),
                ...(params?.accountId && { accountId: params.accountId }),
                ...(params?.categoryId && { categoryId: params.categoryId }),
                ...(params?.isVariableAmount !== undefined && {
                    isVariableAmount: String(params.isVariableAmount),
                }),
                ...(trimmedSearch && { search: trimmedSearch }),
            },
        },
    );

    return data;
}

export async function listRecurringAlerts(params?: ListRecurringAlertsParams) {
    const { data } = await api.get<ListRecurringAlertsResponse>(
        '/recurring-rules/alerts',
        {
            params: {
                ...(params?.daysAhead !== undefined && { daysAhead: params.daysAhead }),
                ...(params?.includeOverdue !== undefined && {
                    includeOverdue: String(params.includeOverdue),
                }),
            },
        },
    );

    return data;
}

export async function createRecurringRule(payload: CreateRecurringRulePayload) {
    const { data } = await api.post<RecurringRuleResponse>(
        '/recurring-rules',
        payload,
    );
    return data.recurringRule;
}

export async function updateRecurringRule(
    id: string,
    payload: UpdateRecurringRulePayload,
) {
    const { data } = await api.put<RecurringRuleResponse>(
        `/recurring-rules/${id}`,
        payload,
    );
    return data.recurringRule;
}

export async function updateRecurringRuleStatus(
    id: string,
    payload: UpdateRecurringRuleStatusPayload,
) {
    const { data } = await api.patch<RecurringRuleResponse>(
        `/recurring-rules/${id}/status`,
        payload,
    );
    return data.recurringRule;
}

export async function deleteRecurringRule(id: string) {
    const { data } = await api.delete<{ message: string; }>(
        `/recurring-rules/${id}`,
    );
    return data;
}

export async function generateRecurringTransactions(
    payload: GenerateRecurringPayload,
) {
    const { data } = await api.post<GenerateRecurringResponse>(
        '/recurring-rules/generate',
        payload,
    );
    return data;
}