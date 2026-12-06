import type { InvoiceStatus, ReimbursementStatus } from '@/types/invoice';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
    OPEN: 'Aberta',
    CLOSED: 'Fechada',
    PAID: 'Paga',
};

export const INVOICE_STATUS_BADGE_CLASSES: Record<InvoiceStatus, string> = {
    OPEN: 'border-sky-200 bg-sky-500/10 text-sky-700',
    CLOSED: 'border-amber-200 bg-amber-500/10 text-amber-700',
    PAID: 'border-emerald-200 bg-emerald-500/10 text-emerald-700',
};

export const REIMBURSEMENT_STATUS_LABELS: Record<ReimbursementStatus, string> =
{
    PENDING: 'Pendente',
    RECEIVED: 'Recebido',
};

export function formatInvoiceRef(year: number, month: number): string {
    return `${String(month).padStart(2, '0')}/${year}`;
}