import { api } from '@/lib/api';
import type {
    CreateTransactionPayload,
    CreateTransactionResponse,
    DeleteInstallmentGroupResponse,
    InstallmentGroupDetailResponse,
    ListTransactionsParams,
    ListTransactionsResponse,
    TransactionResponse,
    UpdateInstallmentGroupPayload,
    UpdateTransactionPayload,
    UpdateTransactionStatusPayload,
} from '@/types/transaction';

function cleanQueryParams(params: ListTransactionsParams) {
    const cleaned: Record<string, string | number> = {};

    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'string' && value.trim() === '') continue;
        cleaned[key] = typeof value === 'string' ? value.trim() : value;
    }

    return cleaned;
}

export async function listTransactions(params: ListTransactionsParams) {
    const { data } = await api.get<ListTransactionsResponse>('/transactions', {
        params: cleanQueryParams(params),
    });
    return data;
}

export async function createTransaction(payload: CreateTransactionPayload) {
    const { data } = await api.post<CreateTransactionResponse>(
        '/transactions',
        payload,
    );
    return data;
}

export async function updateTransaction(
    id: string,
    payload: UpdateTransactionPayload,
) {
    const { data } = await api.put<TransactionResponse>(
        `/transactions/${id}`,
        payload,
    );
    return data.transaction;
}

export async function updateTransactionStatus(
    id: string,
    payload: UpdateTransactionStatusPayload,
) {
    const { data } = await api.patch<TransactionResponse>(
        `/transactions/${id}/status`,
        payload,
    );
    return data.transaction;
}

export async function deleteTransaction(id: string) {
    const { data } = await api.delete<{ message: string; }>(`/transactions/${id}`);
    return data;
}

export async function getInstallmentGroup(id: string) {
    const { data } = await api.get<InstallmentGroupDetailResponse>(
        `/installment-groups/${id}`,
    );
    return data;
}

export async function updateInstallmentGroup(
    id: string,
    payload: UpdateInstallmentGroupPayload,
) {
    const { data } = await api.patch<InstallmentGroupDetailResponse>(
        `/installment-groups/${id}`,
        payload,
    );
    return data;
}

export async function deleteInstallmentGroup(
    id: string,
    scope: 'pending' | 'all',
) {
    const { data } = await api.delete<DeleteInstallmentGroupResponse>(
        `/installment-groups/${id}`,
        { params: { scope } },
    );
    return data;
}