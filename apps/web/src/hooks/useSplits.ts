import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/format';
import {
    createInstallmentGroupSplits,
    createSplit,
    deleteSplit,
    listEligibleExpenseTransactions,
    listSplits,
    updateSplit,
    updateSplitStatus,
} from '@/services/splitService';
import type {
    CreateInstallmentGroupSplitsPayload,
    CreateSplitPayload,
    ListSplitsParams,
    UpdateSplitPayload,
    UpdateSplitStatusPayload,
} from '@/types/split';

function invalidateSplitRelatedQueries(
    queryClient: ReturnType<typeof useQueryClient>,
) {
    queryClient.invalidateQueries({ queryKey: ['splits'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['installment-groups'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
}

export function useSplits(params: ListSplitsParams) {
    return useQuery({
        queryKey: ['splits', 'list', params],
        queryFn: () => listSplits(params),
    });
}

export function useEligibleExpenseTransactions(
    month: string | undefined,
    enabled: boolean,
) {
    return useQuery({
        queryKey: ['splits', 'eligible-expenses', month ?? 'ALL'],
        queryFn: () => listEligibleExpenseTransactions(month),
        enabled,
    });
}

export function useCreateSplit() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CreateSplitPayload) => createSplit(payload),
        onSuccess: () => {
            invalidateSplitRelatedQueries(queryClient);
            toast.success('Rateio criado com sucesso.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível criar o rateio.'),
            );
        },
    });
}

export function useCreateInstallmentGroupSplits() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            groupId,
            payload,
        }: {
            groupId: string;
            payload: CreateInstallmentGroupSplitsPayload;
        }) => createInstallmentGroupSplits(groupId, payload),
        onSuccess: (result) => {
            invalidateSplitRelatedQueries(queryClient);
            toast.success(
                `Rateio aplicado em ${result.createdCount} parcela(s) com sucesso.`,
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(
                    error,
                    'Não foi possível aplicar o rateio no parcelamento.',
                ),
            );
        },
    });
}

export function useUpdateSplit() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateSplitPayload;
        }) => updateSplit(id, payload),
        onSuccess: () => {
            invalidateSplitRelatedQueries(queryClient);
            toast.success('Rateio atualizado com sucesso.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível atualizar o rateio.'),
            );
        },
    });
}

export function useUpdateSplitStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateSplitStatusPayload;
        }) => updateSplitStatus(id, payload),
        onSuccess: (updated) => {
            invalidateSplitRelatedQueries(queryClient);
            toast.success(
                updated.reimbursementStatus === 'RECEIVED'
                    ? `Reembolso de ${updated.personName} marcado como recebido.`
                    : `Reembolso de ${updated.personName} estornado para pendente.`,
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(
                    error,
                    'Não foi possível atualizar o status do reembolso.',
                ),
            );
        },
    });
}

export function useDeleteSplit() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteSplit(id),
        onSuccess: (result) => {
            invalidateSplitRelatedQueries(queryClient);
            toast.success(result.message || 'Rateio removido com sucesso.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível remover o rateio.'),
            );
        },
    });
}