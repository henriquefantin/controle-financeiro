import { api } from '@/lib/api';
import type {
    CreateMerchantPayload,
    ListMerchantsResponse,
    MerchantResponse,
    UpdateMerchantPayload,
} from '@/types/merchant';

export async function listMerchants(params?: {
    includeArchived?: boolean;
    search?: string;
    defaultSubcategoryId?: string;
}) {
    const trimmedSearch = params?.search?.trim();

    const { data } = await api.get<ListMerchantsResponse>('/merchants', {
        params: {
            ...(params?.includeArchived !== undefined && {
                includeArchived: String(params.includeArchived),
            }),
            ...(trimmedSearch && { search: trimmedSearch }),
            ...(params?.defaultSubcategoryId && {
                defaultSubcategoryId: params.defaultSubcategoryId,
            }),
        },
    });
    return data.merchants;
}

export async function createMerchant(payload: CreateMerchantPayload) {
    const { data } = await api.post<MerchantResponse>('/merchants', payload);
    return data.merchant;
}

export async function updateMerchant(
    id: string,
    payload: UpdateMerchantPayload,
) {
    const { data } = await api.put<MerchantResponse>(`/merchants/${id}`, payload);
    return data.merchant;
}

export async function archiveMerchant(id: string, isArchived: boolean) {
    const { data } = await api.patch<MerchantResponse>(
        `/merchants/${id}/archive`,
        { isArchived },
    );
    return data.merchant;
}