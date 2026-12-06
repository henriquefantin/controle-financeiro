import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api';
import {
    createRecurringRule,
    deleteRecurringRule,
    generateRecurringTransactions,
    listRecurringAlerts,
    listRecurringRules,
    updateRecurringRule,
    updateRecurringRuleStatus,
} from '@/services/recurringService';
import type {
    CreateRecurringRulePayload,
    GenerateRecurringPayload,
    ListRecurringAlertsParams,
    ListRecurringRulesParams,
    UpdateRecurringRulePayload,
    UpdateRecurringRuleStatusPayload,
} from '@/types/recurring';

export function useRecurringRules(params?: ListRecurringRulesParams) {
    return useQuery({
        queryKey: ['recurring-rules', 'list', params ?? {}],
        queryFn: () => listRecurringRules(params),
    });
}

export function useRecurringAlerts(params?: ListRecurringAlertsParams) {
    return useQuery({
        queryKey: ['recurring-rules', 'alerts', params ?? {}],
        queryFn: () => listRecurringAlerts(params),
    });
}

export function useCreateRecurringRule() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CreateRecurringRulePayload) =>
            createRecurringRule(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success('Regra de recorrência criada com sucesso.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível criar a recorrência.'),
            );
        },
    });
}

export function useUpdateRecurringRule() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateRecurringRulePayload;
        }) => updateRecurringRule(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success('Recorrência atualizada para gerações futuras.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível atualizar a recorrência.'),
            );
        },
    });
}

export function useUpdateRecurringRuleStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateRecurringRuleStatusPayload;
        }) => updateRecurringRuleStatus(id, payload),
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(
                updated.isActive
                    ? 'Recorrência reativada com sucesso.'
                    : 'Recorrência pausada com sucesso.',
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(
                    error,
                    'Não foi possível alterar o status da recorrência.',
                ),
            );
        },
    });
}

export function useDeleteRecurringRule() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => deleteRecurringRule(id),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(result.message);
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível remover a recorrência.'),
            );
        },
    });
}

export function useGenerateRecurringTransactions() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: GenerateRecurringPayload) =>
            generateRecurringTransactions(payload),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['recurring-rules'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });

            if (result.summary.createdCount > 0) {
                toast.success(
                    `${result.summary.createdCount} lançamento(s) gerado(s) para ${result.month}.`,
                );
            } else {
                toast.info(
                    `Nenhum novo lançamento criado para ${result.month} (${result.summary.skippedCount} ignorado(s)).`,
                );
            }
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(
                    error,
                    'Não foi possível gerar os lançamentos recorrentes.',
                ),
            );
        },
    });
}