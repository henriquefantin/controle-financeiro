import {
    AlertTriangle,
    CheckCircle2,
    OctagonAlert,
    PiggyBank,
    Target,
    Wallet,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/format';
import type { BudgetsSummary } from '@/types/budget';

interface BudgetSummaryCardsProps {
    summary?: BudgetsSummary;
    isLoading?: boolean;
}

export function BudgetSummaryCards({
    summary,
    isLoading,
}: BudgetSummaryCardsProps) {
    if (isLoading) {
        return (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                    <Card key={index}>
                        <CardContent className="space-y-2 p-4">
                            <Skeleton className="h-3.5 w-28" />
                            <Skeleton className="h-7 w-32" />
                            <Skeleton className="h-3 w-40" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    const totalPlanned = summary?.totalPlannedCents ?? 0;
    const totalActual = summary?.totalActualCents ?? 0;
    const totalGross = summary?.totalGrossSpentCents ?? 0;
    const totalReimbursable = summary?.totalReimbursableCents ?? 0;
    const totalRemaining = summary?.totalRemainingCents ?? 0;
    const overallUsage = summary?.overallUsagePercent ?? 0;
    const budgetsCount = summary?.budgetsCount ?? 0;

    const isOverallExceeded = totalRemaining < 0;
    const barPercent = Math.min(100, Math.max(0, overallUsage));
    const barColor =
        overallUsage > 100
            ? 'bg-rose-500'
            : overallUsage >= 80
                ? 'bg-amber-500'
                : 'bg-emerald-500';

    return (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {/* Total Planejado */}
            <Card>
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-muted-foreground">
                            Total Planejado
                        </p>
                        <Target className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold">
                        {formatCurrency(totalPlanned)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {budgetsCount}{' '}
                        {budgetsCount === 1 ? 'teto configurado' : 'tetos configurados'} no
                        mês
                    </p>
                </CardContent>
            </Card>

            {/* Realizado Líquido */}
            <Card>
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-muted-foreground">
                            Realizado (Líquido)
                        </p>
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold">
                        {formatCurrency(totalActual)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {totalReimbursable > 0 ? (
                            <>
                                Bruto {formatCurrency(totalGross)} (−
                                {formatCurrency(totalReimbursable)} reembolsável)
                            </>
                        ) : (
                            'Sem abatimentos de terceiros no período'
                        )}
                    </p>
                </CardContent>
            </Card>

            {/* Saldo Disponível / Consumo Global */}
            <Card>
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-muted-foreground">
                            {isOverallExceeded ? 'Excedente Global' : 'Disponível no Mês'}
                        </p>
                        <PiggyBank
                            className={`h-4 w-4 ${isOverallExceeded ? 'text-rose-500' : 'text-emerald-600'
                                }`}
                        />
                    </div>
                    <p
                        className={`mt-1.5 text-2xl font-bold ${isOverallExceeded ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                    >
                        {isOverallExceeded
                            ? `-${formatCurrency(Math.abs(totalRemaining))}`
                            : formatCurrency(totalRemaining)}
                    </p>
                    <div className="mt-2 space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                                className={`h-full rounded-full transition-all ${barColor}`}
                                style={{ width: `${barPercent}%` }}
                            />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                            {overallUsage.toFixed(1).replace('.', ',')}% do orçamento global
                            consumido
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Saúde dos Tetos */}
            <Card>
                <CardContent className="p-4">
                    <p className="text-xs font-medium text-muted-foreground">
                        Situação dos Tetos
                    </p>
                    <div className="mt-2.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                No limite (&lt; 80%)
                            </span>
                            <span className="font-semibold">{summary?.onTrackCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Atenção (80% – 100%)
                            </span>
                            <span className="font-semibold">{summary?.warningCount ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                                <OctagonAlert className="h-3.5 w-3.5" />
                                Estourados (&gt; 100%)
                            </span>
                            <span className="font-semibold">
                                {summary?.exceededCount ?? 0}
                            </span>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}