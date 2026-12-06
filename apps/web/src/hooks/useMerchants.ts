import { useQuery } from '@tanstack/react-query';
import { listMerchants } from '@/services/merchantService';

export function useMerchants(params?: {
    includeArchived?: boolean;
    search?: string;
    defaultSubcategoryId?: string;
}) {
    return useQuery({
        queryKey: ['merchants', params ?? {}],
        queryFn: () => listMerchants(params),
        staleTime: 1000 * 60 * 5,
    });
}