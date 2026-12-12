import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePeriod } from '@/contexts/PeriodContext';
import { formatMonthYear } from '@/lib/format';

const SHORT_MONTHS = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
] as const;

export function MonthSelector() {
    const {
        year,
        month,
        isCurrentMonth,
        goToPreviousMonth,
        goToNextMonth,
        goToCurrentMonth,
    } = usePeriod();

    const fullLabel = formatMonthYear(year, month);
    const shortLabel = `${SHORT_MONTHS[month - 1] ?? String(month).padStart(2, '0')}/${String(year).slice(-2)}`;

    return (
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border bg-card p-0.5 shadow-xs sm:gap-1 sm:p-1">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={goToPreviousMonth}
                aria-label="Mês anterior"
            >
                <ChevronLeft className="h-4 w-4" />
            </Button>

            <button
                type="button"
                onClick={goToCurrentMonth}
                title={
                    isCurrentMonth
                        ? 'Mês atual'
                        : 'Clique para voltar ao mês atual'
                }
                aria-label={fullLabel}
                className="flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium transition-colors hover:bg-muted sm:min-w-[164px] sm:px-2 sm:text-sm"
            >
                <CalendarDays className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block" />
                <span className="whitespace-nowrap sm:hidden">{shortLabel}</span>
                <span className="hidden truncate sm:inline">{fullLabel}</span>
            </button>

            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={goToNextMonth}
                aria-label="Próximo mês"
            >
                <ChevronRight className="h-4 w-4" />
            </Button>
        </div>
    );
}