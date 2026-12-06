export type CategoryType = 'INCOME' | 'EXPENSE';

export interface Subcategory {
    id: string;
    categoryId: string;
    name: string;
    isArchived: boolean;
}

export interface Category {
    id: string;
    name: string;
    type: CategoryType;
    color: string;
    icon: string | null;
    isArchived: boolean;
    subcategories: Subcategory[];
}

export interface ListCategoriesResponse {
    categories: Category[];
}

export interface CategoryResponse {
    category: Category;
}

export interface SubcategoryResponse {
    subcategory: Subcategory;
}

export interface CreateCategoryPayload {
    name: string;
    type: CategoryType;
    color: string;
    icon?: string | null;
}

export interface UpdateCategoryPayload {
    name?: string;
    color?: string;
    icon?: string | null;
}

export interface CreateSubcategoryPayload {
    name: string;
}

export interface UpdateSubcategoryPayload {
    name: string;
}