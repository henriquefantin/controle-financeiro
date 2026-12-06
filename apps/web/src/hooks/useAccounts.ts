import { useQuery } from '@tanstack/react-query';
import { listAccounts } from '@/services/accountService';
import type { AccountType } from '@/types/account';

export function useAccounts(params?: {
    includeArchived?: boolean;
    type?: AccountType;
}) {
    return useQuery({
        queryKey: ['accounts', params ?? {}],
        queryFn: () => listAccounts(params),
        staleTime: 1000 * 60 * 5,
    });
}