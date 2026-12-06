import { api } from '@/lib/api';
import type {
    CreateInstallmentGroupSplitsPayload,
    CreateInstallmentGroupSplitsResponse,
    CreateSplitPayload,
    EligibleExpenseTransaction,
    ListSplitsParams,
    ListSplitsResponse,
    SplitResponse,
    UpdateSplitPayload,
    UpdateSplitStatusPayload,
} from '@/types/split';

export async function listSplits(params?: ListSplitsParams) {
    const trimmedPerson = params?.personName?.trim();

    const { data } = await api.get<ListSplitsResponse>('/splits', {
        params: {
            ...(params?.month && { month: params.month }),
            ...(trimmedPerson && { personName: trimmedPerson }),
            ...(params?.reimbursementStatus && {
                reimbursementStatus: params.reimbursementStatus,
            }),
            ...(params?.isReimbursable !== undefined && {
                isReimbursable: String(params.isReimbursable),
            }),
            ...(params?.invoiceId && { invoiceId: params.invoiceId }),
            ...(params?.installmentGroupId && {
                installmentGroupId: params.installmentGroupId,
            }),
            ...(params?.page && { page: params.page }),
            ...(params?.limit && { limit: params.limit }),
        },
    });

    return data;
}

export async function createSplit(payload: CreateSplitPayload) {
    const { data } = await api.post<SplitResponse>('/splits', payload);
    return data.split;
}

export async function createInstallmentGroupSplits(
    groupId: string,
    payload: CreateInstallmentGroupSplitsPayload,
) {
    const { data } = await api.post<CreateInstallmentGroupSplitsResponse>(
        `/splits/installment-group/${groupId}`,
        payload,
    );
    return data;
}

export async function updateSplit(id: string, payload: UpdateSplitPayload) {
    const { data } = await api.put<SplitResponse>(`/splits/${id}`, payload);
    return data.split;
}

export async function updateSplitStatus(
    id: string,
    payload: UpdateSplitStatusPayload,
) {
    const { data } = await api.patch<SplitResponse>(
        `/splits/${id}/status`,
        payload,
    );
    return data.split;
}

export async function deleteSplit(id: string) {
    const { data } = await api.delete<{ message: string; }>(`/splits/${id}`);
    return data;
}

export async function listEligibleExpenseTransactions(month?: string) {
    const { data } = await api.get<{
        transactions: EligibleExpenseTransaction[];
    }>('/transactions', {
        params: {
            type: 'EXPENSE',
            limit: 100,
            ...(month && { month }),
        },
    });

    return data.transactions.filter((tx) => tx.status !== 'CANCELLED');
}