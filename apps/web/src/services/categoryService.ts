import { api } from '@/lib/api';
import type {
    CategoryResponse,
    CategoryType,
    CreateCategoryPayload,
    CreateSubcategoryPayload,
    ListCategoriesResponse,
    SubcategoryResponse,
    UpdateCategoryPayload,
    UpdateSubcategoryPayload,
} from '@/types/category';

export async function listCategories(params?: {
    includeArchived?: boolean;
    type?: CategoryType;
}) {
    const { data } = await api.get<ListCategoriesResponse>('/categories', {
        params: {
            ...(params?.includeArchived !== undefined && {
                includeArchived: String(params.includeArchived),
            }),
            ...(params?.type && { type: params.type }),
        },
    });
    return data.categories;
}

export async function createCategory(payload: CreateCategoryPayload) {
    const { data } = await api.post<CategoryResponse>('/categories', payload);
    return data.category;
}

export async function updateCategory(
    id: string,
    payload: UpdateCategoryPayload,
) {
    const { data } = await api.put<CategoryResponse>(
        `/categories/${id}`,
        payload,
    );
    return data.category;
}

export async function archiveCategory(id: string, isArchived: boolean) {
    const { data } = await api.patch<CategoryResponse>(
        `/categories/${id}/archive`,
        { isArchived },
    );
    return data.category;
}

export async function createSubcategory(
    categoryId: string,
    payload: CreateSubcategoryPayload,
) {
    const { data } = await api.post<SubcategoryResponse>(
        `/categories/${categoryId}/subcategories`,
        payload,
    );
    return data.subcategory;
}

export async function updateSubcategory(
    categoryId: string,
    subcategoryId: string,
    payload: UpdateSubcategoryPayload,
) {
    const { data } = await api.put<SubcategoryResponse>(
        `/categories/${categoryId}/subcategories/${subcategoryId}`,
        payload,
    );
    return data.subcategory;
}

export async function archiveSubcategory(
    categoryId: string,
    subcategoryId: string,
    isArchived: boolean,
) {
    const { data } = await api.patch<SubcategoryResponse>(
        `/categories/${categoryId}/subcategories/${subcategoryId}/archive`,
        { isArchived },
    );
    return data.subcategory;
}