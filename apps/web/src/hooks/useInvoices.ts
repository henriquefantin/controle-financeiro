import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/format';
import {
    getInvoiceById,
    listInvoices,
    payInvoice,
    reverseInvoicePayment,
    updateInvoiceStatus,
} from '@/services/invoiceService';
import type {
    ListInvoicesParams,
    PayInvoicePayload,
    UpdateInvoiceStatusPayload,
} from '@/types/invoice';

export function useInvoices(params: ListInvoicesParams) {
    return useQuery({
        queryKey: ['invoices', 'list', params],
        queryFn: () => listInvoices(params),
    });
}

export function useInvoiceDetail(invoiceId: string | null) {
    return useQuery({
        queryKey: ['invoices', 'detail', invoiceId],
        queryFn: () => getInvoiceById(invoiceId!),
        enabled: Boolean(invoiceId),
    });
}

export function useUpdateInvoiceStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateInvoiceStatusPayload;
        }) => updateInvoiceStatus(id, payload),
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(
                updated.status === 'CLOSED'
                    ? 'Fatura fechada com sucesso.'
                    : 'Fatura reaberta com sucesso.',
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível alterar o status da fatura.'),
            );
        },
    });
}

export function usePayInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: PayInvoicePayload;
        }) => payInvoice(id, payload),
        onSuccess: (result) => {
            queryClient.setQueryData(
                ['invoices', 'detail', result.invoice.id],
                result.invoice,
            );
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['installment-groups'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });

            toast.success(
                result.invoice.status === 'PAID'
                    ? 'Fatura quitada integralmente!'
                    : 'Pagamento parcial registrado com sucesso.',
            );
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível registrar o pagamento.'),
            );
        },
    });
}

export function useReverseInvoicePayment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            invoiceId,
            paymentId,
        }: {
            invoiceId: string;
            paymentId: string;
        }) => reverseInvoicePayment(invoiceId, paymentId),
        onSuccess: (result) => {
            queryClient.setQueryData(
                ['invoices', 'detail', result.invoice.id],
                result.invoice,
            );
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['installment-groups'] });
            queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            toast.success(result.message);
        },
        onError: (error) => {
            toast.error(
                getApiErrorMessage(error, 'Não foi possível estornar o pagamento.'),
            );
        },
    });
}