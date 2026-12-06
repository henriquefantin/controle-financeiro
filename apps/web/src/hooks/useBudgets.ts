import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/format';
import {
    copyBudgetsMonth,
    deleteBudget,
    listBudgets,
    upsertBudget,
} from '@/services/budgetService';
import type {
    CopyBudgetsMonthPayload,
    ListBudgetsParams,
    UpsertBudgetPayload,
} from '@/types/budget';

export function useBudgets(params: ListBudgetsParams) {
    return useQuery({
        queryKey: ['budgets', 'list', params],
        queryFn: () => listBudgets(params),
    });
}

export function useUpsertBudget() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: UpsertBudgetPayload) => upsertBudget(payload),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(
                result.created
                    ? 'Orçamento criado com sucesso.'
                    : 'Orçamento atualizado com sucesso.',
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível salvar o orçamento.'),
            );
        },
    });
}

export function useCopyBudgetsMonth() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CopyBudgetsMonthPayload) => copyBudgetsMonth(payload),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });

            const parts: string[] = [];
            if (result.createdCount > 0) parts.push(`${result.createdCount} criado(s)`);
            if (result.updatedCount > 0) parts.push(`${result.updatedCount} atualizado(s)`);
            if (result.skippedCount > 0) parts.push(`${result.skippedCount} ignorado(s)`);

            const summary = parts.length > 0 ? parts.join(', ') : 'nenhuma alteração';
            toast.success(`Cópia concluída: ${summary}.`);
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(
                    error,
                    'Não foi possível copiar os orçamentos do mês selecionado.',
                ),
            );
        },
    });
}

export function useDeleteBudget() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteBudget(id),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(result.message);
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível remover o orçamento.'),
            );
        },
    });
}