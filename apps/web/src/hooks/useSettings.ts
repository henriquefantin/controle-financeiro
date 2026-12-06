import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    archiveAccount,
    createAccount,
    listAccounts,
    updateAccount,
} from '@/services/accountService';
import {
    archiveCategory,
    archiveSubcategory,
    createCategory,
    createSubcategory,
    listCategories,
    updateCategory,
    updateSubcategory,
} from '@/services/categoryService';
import {
    createHousehold,
    createHouseholdInvite,
    getHousehold,
    joinHousehold,
    leaveHousehold,
    listHouseholdInvites,
    removeHouseholdMember,
    revokeHouseholdInvite,
    transferHouseholdOwnership,
    updateHousehold,
} from '@/services/householdService';
import {
    archiveMerchant,
    createMerchant,
    listMerchants,
    updateMerchant,
} from '@/services/merchantService';
import type {
    AccountType,
    CreateAccountPayload,
    UpdateAccountPayload,
} from '@/types/account';
import type {
    CategoryType,
    CreateCategoryPayload,
    CreateSubcategoryPayload,
    UpdateCategoryPayload,
    UpdateSubcategoryPayload,
} from '@/types/category';
import type {
    CreateHouseholdPayload,
    CreateInvitePayload,
    JoinHouseholdPayload,
    UpdateHouseholdPayload,
} from '@/types/household';
import type {
    CreateMerchantPayload,
    UpdateMerchantPayload,
} from '@/types/merchant';

// ==================== CONTAS ====================

export function useSettingsAccounts(params?: {
    includeArchived?: boolean;
    type?: AccountType;
}) {
    return useQuery({
        queryKey: ['accounts', params ?? {}],
        queryFn: () => listAccounts(params),
    });
}

export function useCreateAccount() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateAccountPayload) => createAccount(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

export function useUpdateAccount() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateAccountPayload;
        }) => updateAccount(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

export function useArchiveAccount() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, isArchived }: { id: string; isArchived: boolean; }) =>
            archiveAccount(id, isArchived),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

// ==================== CATEGORIAS E SUBCATEGORIAS ====================

export function useSettingsCategories(params?: {
    includeArchived?: boolean;
    type?: CategoryType;
}) {
    return useQuery({
        queryKey: ['categories', params ?? {}],
        queryFn: () => listCategories(params),
    });
}

export function useCreateCategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateCategoryPayload) => createCategory(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

export function useUpdateCategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateCategoryPayload;
        }) => updateCategory(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

export function useArchiveCategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, isArchived }: { id: string; isArchived: boolean; }) =>
            archiveCategory(id, isArchived),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
        },
    });
}

export function useCreateSubcategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            categoryId,
            payload,
        }: {
            categoryId: string;
            payload: CreateSubcategoryPayload;
        }) => createSubcategory(categoryId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
        },
    });
}

export function useUpdateSubcategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            categoryId,
            subcategoryId,
            payload,
        }: {
            categoryId: string;
            subcategoryId: string;
            payload: UpdateSubcategoryPayload;
        }) => updateSubcategory(categoryId, subcategoryId, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        },
    });
}

export function useArchiveSubcategory() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            categoryId,
            subcategoryId,
            isArchived,
        }: {
            categoryId: string;
            subcategoryId: string;
            isArchived: boolean;
        }) => archiveSubcategory(categoryId, subcategoryId, isArchived),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
        },
    });
}

// ==================== ESTABELECIMENTOS ====================

export function useSettingsMerchants(params?: {
    includeArchived?: boolean;
    search?: string;
}) {
    return useQuery({
        queryKey: ['merchants', params ?? {}],
        queryFn: () => listMerchants(params),
    });
}

export function useCreateMerchant() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateMerchantPayload) => createMerchant(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
        },
    });
}

export function useUpdateMerchant() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateMerchantPayload;
        }) => updateMerchant(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
        },
    });
}

export function useArchiveMerchant() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, isArchived }: { id: string; isArchived: boolean; }) =>
            archiveMerchant(id, isArchived),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['merchants'] });
        },
    });
}

// ==================== FAMÍLIA (HOUSEHOLD) ====================

export function useHousehold() {
    return useQuery({
        queryKey: ['household'],
        queryFn: getHousehold,
    });
}

export function useHouseholdInvites(enabled: boolean) {
    return useQuery({
        queryKey: ['household-invites'],
        queryFn: listHouseholdInvites,
        enabled,
    });
}

export function useCreateHousehold() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateHouseholdPayload) => createHousehold(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}

export function useUpdateHousehold() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: UpdateHouseholdPayload) => updateHousehold(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
        },
    });
}

export function useCreateHouseholdInvite() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: CreateInvitePayload) =>
            createHouseholdInvite(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}

export function useRevokeHouseholdInvite() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (inviteId: string) => revokeHouseholdInvite(inviteId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}

export function useJoinHousehold() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: JoinHouseholdPayload) => joinHousehold(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}

export function useLeaveHousehold() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => leaveHousehold(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}

export function useRemoveHouseholdMember() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (memberId: string) => removeHouseholdMember(memberId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
        },
    });
}

export function useTransferHouseholdOwnership() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (memberId: string) => transferHouseholdOwnership(memberId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['household'] });
            queryClient.invalidateQueries({ queryKey: ['household-invites'] });
        },
    });
}