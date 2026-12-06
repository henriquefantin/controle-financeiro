import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import { getCurrentYearMonth } from '@/lib/format';

interface PeriodState {
    year: number;
    month: number; // 1 a 12
}

interface PeriodContextValue {
    year: number;
    month: number; // 1 a 12
    monthParam: string; // "YYYY-MM"
    isCurrentMonth: boolean;
    setPeriod: (year: number, month: number) => void;
    goToPreviousMonth: () => void;
    goToNextMonth: () => void;
    goToCurrentMonth: () => void;
}

const PeriodContext = createContext<PeriodContextValue | null>(null);

export function PeriodProvider({ children }: { children: ReactNode; }) {
    const [period, setPeriodState] = useState<PeriodState>(() => {
        const { year, month } = getCurrentYearMonth();
        return { year, month };
    });

    const setPeriod = useCallback((nextYear: number, nextMonth: number) => {
        setPeriodState({ year: nextYear, month: nextMonth });
    }, []);

    const goToPreviousMonth = useCallback(() => {
        setPeriodState((prev) =>
            prev.month === 1
                ? { year: prev.year - 1, month: 12 }
                : { year: prev.year, month: prev.month - 1 },
        );
    }, []);

    const goToNextMonth = useCallback(() => {
        setPeriodState((prev) =>
            prev.month === 12
                ? { year: prev.year + 1, month: 1 }
                : { year: prev.year, month: prev.month + 1 },
        );
    }, []);

    const goToCurrentMonth = useCallback(() => {
        const { year, month } = getCurrentYearMonth();
        setPeriodState({ year, month });
    }, []);

    const value = useMemo<PeriodContextValue>(() => {
        const current = getCurrentYearMonth();
        const { year, month } = period;
        const monthParam = `${year}-${String(month).padStart(2, '0')}`;

        return {
            year,
            month,
            monthParam,
            isCurrentMonth: year === current.year && month === current.month,
            setPeriod,
            goToPreviousMonth,
            goToNextMonth,
            goToCurrentMonth,
        };
    }, [
        period,
        setPeriod,
        goToPreviousMonth,
        goToNextMonth,
        goToCurrentMonth,
    ]);

    return (
        <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
    );
}

export function usePeriod() {
    const context = useContext(PeriodContext);

    if (!context) {
        throw new Error('usePeriod deve ser utilizado dentro de um PeriodProvider.');
    }

    return context;
}