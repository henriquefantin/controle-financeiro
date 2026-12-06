import type {
    InstallmentSplitMode,
    InstallmentSplitScope,
    ReimbursementStatus,
    SplitPersonSummary,
    SplitsSummary,
} from '@/types/split';

export const REIMBURSEMENT_STATUS_LABELS: Record<ReimbursementStatus, string> =
{
    PENDING: 'Pendente',
    RECEIVED: 'Recebido',
};

export const REIMBURSEMENT_STATUS_BADGE_CLASSES: Record<
    ReimbursementStatus,
    string
> = {
    PENDING: 'border-amber-200 bg-amber-500/10 text-amber-700',
    RECEIVED: 'border-emerald-200 bg-emerald-500/10 text-emerald-700',
};

export const SPLIT_MODE_LABELS: Record<InstallmentSplitMode, string> = {
    FULL: '100% de cada parcela (Integral)',
    FIXED_AMOUNT: 'Valor fixo por parcela (R$)',
    PERCENTAGE: 'Percentual sobre cada parcela (%)',
};

export const SPLIT_SCOPE_LABELS: Record<InstallmentSplitScope, string> = {
    pending: 'Apenas parcelas pendentes',
    all: 'Todas as parcelas ativas',
};

export function formatCentsBRL(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(cents / 100);
}

export function centsToInputString(cents: number): string {
    return (cents / 100).toFixed(2).replace('.', ',');
}

export function parseCurrencyInputToCents(raw: string): number {
    const cleaned = raw.replace(/[^\d,.-]/g, '').trim();
    if (!cleaned) return 0;

    const normalized = cleaned.includes(',')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned;

    const value = Number(normalized);
    if (!Number.isFinite(value) || value <= 0) return 0;

    return Math.round(value * 100);
}

export function formatDateBR(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    const dateOnly = dateStr.slice(0, 10);
    const [year, month, day] = dateOnly.split('-');
    if (!year || !month || !day) return dateStr;
    return `${day}/${month}/${year}`;
}

export function getTodayDateOnly(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function resolveSummaryTotals(summary?: SplitsSummary) {
    const pending = summary?.pendingReimbursementCents ?? 0;
    const received = summary?.receivedReimbursementCents ?? 0;
    const reimbursable =
        summary?.reimbursableTotalCents ??
        summary?.totalReimbursableCents ??
        pending + received;
    const total =
        summary?.totalSplitAmountCents ?? summary?.totalAmountCents ?? reimbursable;
    const nonReimbursable =
        summary?.nonReimbursableTotalCents ??
        summary?.nonReimbursableCents ??
        Math.max(0, total - reimbursable);

    return {
        pending,
        received,
        reimbursable,
        nonReimbursable,
        total,
    };
}

export function resolvePersonCount(person: SplitPersonSummary): number {
    return person.splitsCount ?? person.count ?? 0;
}