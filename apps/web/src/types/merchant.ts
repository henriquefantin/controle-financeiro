import type { CategoryType } from './category';

export interface MerchantDefaultSubcategory {
    id: string;
    name: string;
    isArchived: boolean;
    category: {
        id: string;
        name: string;
        type: CategoryType;
        color: string;
        icon: string | null;
        isArchived: boolean;
    };
}

export interface Merchant {
    id: string;
    name: string;
    defaultSubcategoryId: string | null;
    isArchived: boolean;
    defaultSubcategory: MerchantDefaultSubcategory | null;
}

export interface ListMerchantsResponse {
    merchants: Merchant[];
}

export interface MerchantResponse {
    merchant: Merchant;
}

export interface CreateMerchantPayload {
    name: string;
    defaultSubcategoryId?: string | null;
}

export interface UpdateMerchantPayload {
    name?: string;
    defaultSubcategoryId?: string | null;
}