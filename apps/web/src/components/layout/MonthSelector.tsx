import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePeriod } from '@/contexts/PeriodContext';
import { formatMonthYear } from '@/lib/format';

export function MonthSelector() {
    const {
        year,
        month,
        isCurrentMonth,
        goToPreviousMonth,
        goToNextMonth,
        goToCurrentMonth,
    } = usePeriod();

    return (
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1 shadow-xs">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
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
                className="flex min-w-[148px] items-center justify-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium transition-colors hover:bg-muted sm:min-w-[164px]"
            >
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="truncate">{formatMonthYear(year, month)}</span>
            </button>

            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={goToNextMonth}
                aria-label="Próximo mês"
            >
                <ChevronRight className="h-4 w-4" />
            </Button>
        </div>
    );
}