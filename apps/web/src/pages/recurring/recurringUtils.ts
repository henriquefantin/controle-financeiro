import type { CostNature } from '@/types/transaction';
import type {
    GenerateSkippedReason,
    RecurringAlertUrgency,
} from '@/types/recurring';

export const COST_NATURE_LABELS: Record<CostNature, string> = {
    FIXED: 'Fixo',
    SUBSCRIPTION: 'Assinatura',
    VARIABLE: 'Variável',
    SEASONAL: 'Sazonal',
};

export const SKIPPED_REASON_LABELS: Record<GenerateSkippedReason, string> = {
    ALREADY_GENERATED: 'Já gerado no mês',
    OUT_OF_DATE_RANGE: 'Fora da vigência',
    ARCHIVED_ACCOUNT: 'Conta arquivada',
    INVOICE_UNAVAILABLE: 'Fatura indisponível',
};

export const URGENCY_LABELS: Record<RecurringAlertUrgency, string> = {
    OVERDUE: 'Vencido',
    TODAY: 'Hoje',
    UPCOMING: 'Próximo',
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

    // Aceita tanto "1.250,90" quanto "1250.90"
    const normalized = cleaned.includes(',')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned;

    const value = Number(normalized);
    if (!Number.isFinite(value) || value <= 0) return 0;

    return Math.round(value * 100);
}

export function formatDateBR(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    return `${day}/${month}/${year}`;
}

export function formatMonthLabel(monthParam: string): string {
    const [yearStr, monthStr] = monthParam.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (!year || !month) return monthParam;

    const date = new Date(year, month - 1, 1);
    const formatted = new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
    }).format(date);

    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function getTodayDateOnly(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}