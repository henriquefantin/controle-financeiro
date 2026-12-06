import type { BudgetStatus } from '@/types/budget';

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
    ON_TRACK: 'No limite',
    WARNING: 'Atenção',
    EXCEEDED: 'Estourado',
};

export const MONTH_OPTIONS = [
    { value: 1, label: 'Janeiro' },
    { value: 2, label: 'Fevereiro' },
    { value: 3, label: 'Março' },
    { value: 4, label: 'Abril' },
    { value: 5, label: 'Maio' },
    { value: 6, label: 'Junho' },
    { value: 7, label: 'Julho' },
    { value: 8, label: 'Agosto' },
    { value: 9, label: 'Setembro' },
    { value: 10, label: 'Outubro' },
    { value: 11, label: 'Novembro' },
    { value: 12, label: 'Dezembro' },
] as const;

export function formatMonthYearLabel(year: number, month: number): string {
    const monthEntry = MONTH_OPTIONS.find((item) => item.value === month);
    return `${monthEntry?.label ?? String(month).padStart(2, '0')} de ${year}`;
}

export function getPreviousMonthYear(year: number, month: number) {
    if (month === 1) {
        return { year: year - 1, month: 12 };
    }
    return { year, month: month - 1 };
}