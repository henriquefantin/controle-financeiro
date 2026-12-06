import { api } from '@/lib/api';
import type {
    InvoiceDetailResponse,
    InvoiceItemResponse,
    ListInvoicesParams,
    ListInvoicesResponse,
    PayInvoicePayload,
    PayInvoiceResponse,
    ReverseInvoicePaymentResponse,
    UpdateInvoiceStatusPayload,
} from '@/types/invoice';

function cleanQueryParams(params: ListInvoicesParams) {
    const cleaned: Record<string, string | number> = {};

    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'string' && value.trim() === '') continue;
        cleaned[key] = value;
    }

    return cleaned;
}

export async function listInvoices(params: ListInvoicesParams) {
    const { data } = await api.get<ListInvoicesResponse>('/invoices', {
        params: cleanQueryParams(params),
    });
    return data;
}

export async function getInvoiceById(id: string) {
    const { data } = await api.get<InvoiceDetailResponse>(`/invoices/${id}`);
    return data.invoice;
}

export async function updateInvoiceStatus(
    id: string,
    payload: UpdateInvoiceStatusPayload,
) {
    const { data } = await api.patch<InvoiceItemResponse>(
        `/invoices/${id}/status`,
        payload,
    );
    return data.invoice;
}

export async function payInvoice(id: string, payload: PayInvoicePayload) {
    const { data } = await api.post<PayInvoiceResponse>(
        `/invoices/${id}/pay`,
        payload,
    );
    return data;
}

export async function reverseInvoicePayment(
    invoiceId: string,
    paymentId: string,
) {
    const { data } = await api.delete<ReverseInvoicePaymentResponse>(
        `/invoices/${invoiceId}/payments/${paymentId}`,
    );
    return data;
}