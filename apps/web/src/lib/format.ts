import axios from 'axios';
import type { ApiErrorResponse } from '@/types/auth';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
});

const brlCompactFormatter = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

// Converte inteiro em centavos para moeda formatada (ex.: 13575 -> R$ 135,75)
export function formatCentsToBRL(cents: number): string {
    return brlFormatter.format(cents / 100);
}

// Converte centavos para texto numérico sem o prefixo "R$" (ex.: 13575 -> 135,75)
export function formatCentsToInput(cents: number): string {
    return brlCompactFormatter.format(cents / 100);
}

// Converte texto digitado pelo usuário ("1.234,56", "R$ 135,75", "135.75") para centavos inteiros
export function parseBRLToCents(rawValue: string): number {
    const cleaned = rawValue.replace(/[R$\s]/g, '').trim();

    if (!cleaned) {
        return Number.NaN;
    }

    // Se houver vírgula, assume padrão PT-BR (ponto como milhar e vírgula como decimal)
    const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
    const parsed = Number(normalized);

    if (!Number.isFinite(parsed)) {
        return Number.NaN;
    }

    return Math.round(parsed * 100);
}

// Formata data "YYYY-MM-DD" para "DD/MM/YYYY"
export function formatDateOnlyToBR(dateStr: string | null | undefined): string {
    if (!dateStr) {
        return '—';
    }

    const [datePart] = dateStr.split('T');
    const [year, month, day] = datePart.split('-');

    if (!year || !month || !day) {
        return dateStr;
    }

    return `${day}/${month}/${year}`;
}

// Retorna a data atual no formato "YYYY-MM-DD"
export function getTodayDateOnly(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

// Retorna ano, mês ("YYYY-MM") para filtros de telas
export function getCurrentYearMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    return {
        year,
        month,
        monthParam: `${year}-${String(month).padStart(2, '0')}`,
    };
}

// Formata mês e ano para exibição em cabeçalhos (ex.: 2026, 10 -> Outubro de 2026)
export function formatMonthYear(year: number, month: number): string {
    const date = new Date(Date.UTC(year, month - 1, 15));
    const formatted = new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(date);

    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

// Formata "YYYY-MM" para rótulo curto de gráfico (ex.: "2026-12" -> "Dez/26").
export function formatShortYearMonth(yearMonth: string | null | undefined): string {
    if (!yearMonth) {
        return '—';
    }

    const [yearStr, monthStr] = yearMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (!year || !month) {
        return yearMonth;
    }

    const date = new Date(Date.UTC(year, month - 1, 15));
    const shortMonth = new Intl.DateTimeFormat('pt-BR', {
        month: 'short',
        timeZone: 'UTC',
    })
        .format(date)
        .replace('.', '');

    const capitalized = shortMonth.charAt(0).toUpperCase() + shortMonth.slice(1);

    return `${capitalized}/${String(year).slice(-2)}`;
}

// Formata centavos de forma compacta para eixos de gráfico (ex.: 650000 -> "R$ 6,5 mil").
export function formatCentsCompact(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        notation: 'compact',
        maximumFractionDigits: 1,
    }).format(cents / 100);
}

export function formatCurrency(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(cents / 100);
}

export function formatDateBR(dateStr: string): string {
    if (!dateStr) return '—';
    const [year, month, day] = dateStr.slice(0, 10).split('-');
    if (!year || !month || !day) return dateStr;
    return `${day}/${month}/${year}`;
}

export function getTodayDateInput(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}


// Converte input monetário ("1.234,56" ou "1234.56") para inteiro em centavos.
export function parseCurrencyToCents(raw: string): number {
    const cleaned = raw.replace(/[^\d.,]/g, '').trim();
    if (!cleaned) return 0;

    let normalized = cleaned;
    if (cleaned.includes(',') && cleaned.includes('.')) {
        normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (cleaned.includes(',')) {
        normalized = cleaned.replace(',', '.');
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100);
}

export function centsToInputString(cents: number): string {
    return (cents / 100).toFixed(2).replace('.', ',');
}

export function getApiErrorMessage(
    error: unknown,
    fallback = 'Ocorreu um erro ao processar a solicitação.',
): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const data = error.response?.data;
        if (data?.errors && data.errors.length > 0) {
            return data.errors.map((e) => e.message).join(' ');
        }
        if (data?.message) {
            return data.message;
        }
    }
    return fallback;
}