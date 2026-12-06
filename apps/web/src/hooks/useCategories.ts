import { useQuery } from '@tanstack/react-query';
import { listCategories } from '@/services/categoryService';
import type { CategoryType } from '@/types/category';

export function useCategories(params?: {
    includeArchived?: boolean;
    type?: CategoryType;
}) {
    return useQuery({
        queryKey: ['categories', params ?? {}],
        queryFn: () => listCategories(params),
        staleTime: 1000 * 60 * 5,
    });
}