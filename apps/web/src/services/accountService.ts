import { api } from '@/lib/api';
import type {
    AccountResponse,
    AccountType,
    CreateAccountPayload,
    ListAccountsResponse,
    UpdateAccountPayload,
} from '@/types/account';

export async function listAccounts(params?: {
    includeArchived?: boolean;
    type?: AccountType;
}) {
    const { data } = await api.get<ListAccountsResponse>('/accounts', {
        params: {
            ...(params?.includeArchived !== undefined && {
                includeArchived: String(params.includeArchived),
            }),
            ...(params?.type && { type: params.type }),
        },
    });
    return data.accounts;
}

export async function createAccount(payload: CreateAccountPayload) {
    const { data } = await api.post<AccountResponse>('/accounts', payload);
    return data.account;
}

export async function updateAccount(id: string, payload: UpdateAccountPayload) {
    const { data } = await api.put<AccountResponse>(`/accounts/${id}`, payload);
    return data.account;
}

export async function archiveAccount(id: string, isArchived: boolean) {
    const { data } = await api.patch<AccountResponse>(`/accounts/${id}/archive`, {
        isArchived,
    });
    return data.account;
}