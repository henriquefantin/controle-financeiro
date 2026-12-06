import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/format';
import {
    createTransaction,
    deleteInstallmentGroup,
    deleteTransaction,
    getInstallmentGroup,
    listTransactions,
    updateInstallmentGroup,
    updateTransaction,
    updateTransactionStatus,
} from '@/services/transactionService';
import type {
    CreateTransactionPayload,
    ListTransactionsParams,
    UpdateInstallmentGroupPayload,
    UpdateTransactionPayload,
    UpdateTransactionStatusPayload,
} from '@/types/transaction';

function useInvalidateFinanceQueries() {
    const queryClient = useQueryClient();

    return () => {
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['installment-groups'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['budgets'] });
    };
}

export function useTransactions(params: ListTransactionsParams) {
    return useQuery({
        queryKey: ['transactions', params],
        queryFn: () => listTransactions(params),
        placeholderData: (previousData) => previousData,
    });
}

export function useInstallmentGroup(groupId: string | null) {
    return useQuery({
        queryKey: ['installment-groups', groupId],
        queryFn: () => getInstallmentGroup(groupId!),
        enabled: Boolean(groupId),
    });
}

export function useCreateTransaction() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: (payload: CreateTransactionPayload) =>
            createTransaction(payload),
        onSuccess: (data) => {
            invalidate();
            if (data.installmentGroup) {
                toast.success(
                    `Parcelamento em ${data.installmentGroup.totalInstallments}x criado com sucesso.`,
                );
            } else {
                toast.success('Lançamento criado com sucesso.');
            }
        },
        onError: (error) => {
            toast.error(getApiErrorMessage(error, 'Erro ao criar lançamento.'));
        },
    });
}

export function useUpdateTransaction() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateTransactionPayload;
        }) => updateTransaction(id, payload),
        onSuccess: () => {
            invalidate();
            toast.success('Lançamento atualizado com sucesso.');
        },
        onError: (error) => {
            toast.error(getApiErrorMessage(error, 'Erro ao atualizar lançamento.'));
        },
    });
}

export function useUpdateTransactionStatus() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateTransactionStatusPayload;
        }) => updateTransactionStatus(id, payload),
        onSuccess: (transaction) => {
            invalidate();
            const label =
                transaction.status === 'PAID'
                    ? 'marcado como pago'
                    : transaction.status === 'PENDING'
                        ? 'reaberto como pendente'
                        : `atualizado para ${transaction.status}`;
            toast.success(`Lançamento ${label}.`);
        },
        onError: (error) => {
            toast.error(getApiErrorMessage(error, 'Erro ao alterar status.'));
        },
    });
}

export function useDeleteTransaction() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: (id: string) => deleteTransaction(id),
        onSuccess: () => {
            invalidate();
            toast.success('Lançamento removido com sucesso.');
        },
        onError: (error) => {
            toast.error(getApiErrorMessage(error, 'Erro ao remover lançamento.'));
        },
    });
}

export function useUpdateInstallmentGroup() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateInstallmentGroupPayload;
        }) => updateInstallmentGroup(id, payload),
        onSuccess: () => {
            invalidate();
            toast.success('Parcelas pendentes atualizadas com sucesso.');
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Erro ao atualizar parcelamento.'),
            );
        },
    });
}

export function useDeleteInstallmentGroup() {
    const invalidate = useInvalidateFinanceQueries();

    return useMutation({
        mutationFn: ({ id, scope }: { id: string; scope: 'pending' | 'all'; }) =>
            deleteInstallmentGroup(id, scope),
        onSuccess: (data) => {
            invalidate();
            toast.success(data.message);
        },
        onError: (error) => {
            toast.error(getApiErrorMessage(error, 'Erro ao remover parcelamento.'));
        },
    });
}