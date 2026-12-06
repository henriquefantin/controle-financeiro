import {
    ArrowDownRight,
    ArrowUpRight,
    HandCoins,
    PiggyBank,
    TrendingDown,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCentsToBRL } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DashboardSummaryResponse } from '@/types/dashboard';

interface KpiCardsProps {
    data?: DashboardSummaryResponse;
    isLoading: boolean;
    viewMode: 'accrual' | 'cashflow';
}

function MomBadge({
    diffPercent,
    invertColors = false,
}: {
    diffPercent: number | null | undefined;
    invertColors?: boolean;
}) {
    if (diffPercent === null || diffPercent === undefined) {
        return (
            <span className="text-xs text-muted-foreground">
                Sem base no mês anterior
            </span>
        );
    }

    const isUp = diffPercent > 0;
    const isNeutral = diffPercent === 0;
    const isPositive = invertColors ? !isUp : isUp;

    const Icon = isUp ? ArrowUpRight : ArrowDownRight;

    return (
        <span
            className={cn(
                'inline-flex items-center gap-0.5 text-xs font-medium',
                isNeutral
                    ? 'text-muted-foreground'
                    : isPositive
                        ? 'text-emerald-600'
                        : 'text-rose-600',
            )}
        >
            {!isNeutral && <Icon className="h-3.5 w-3.5" />}
            {isUp ? '+' : ''}
            {diffPercent.toFixed(1)}% vs. mês ant.
        </span>
    );
}

export function KpiCards({ data, isLoading, viewMode }: KpiCardsProps) {
    if (isLoading || !data) {
        return (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                    <Card key={index}>
                        <CardHeader className="pb-2">
                            <Skeleton className="h-4 w-28" />
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <Skeleton className="h-7 w-36" />
                            <Skeleton className="h-3.5 w-24" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    const { kpis, cashFlow, comparisonWithPreviousMonth } = data;
    const isCashFlow = viewMode === 'cashflow';

    const displayedExpenseCents = isCashFlow
        ? cashFlow.projectedCashOutflowCents
        : kpis.netExpenseCents;

    const displayedBalanceCents = isCashFlow
        ? cashFlow.projectedCashBalanceWithReimbursementsCents
        : kpis.netBalanceCents;

    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* 1. Receitas */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        Receitas do Mês
                    </CardTitle>
                    <div className="rounded-md bg-emerald-500/10 p-1.5 text-emerald-600">
                        <TrendingUp className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent className="space-y-1">
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                        {formatCentsToBRL(kpis.totalIncomeCents)}
                    </p>
                    {isCashFlow ? (
                        <span className="text-xs text-muted-foreground">
                            Recebido: {formatCentsToBRL(cashFlow.receivedIncomeCents)}
                        </span>
                    ) : (
                        <MomBadge
                            diffPercent={comparisonWithPreviousMonth.incomeDiffPercent}
                        />
                    )}
                </CardContent>
            </Card>

            {/* 2. Despesas (Efetivo vs. Fluxo de Caixa) */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        {isCashFlow ? 'Saídas de Caixa (Bruto)' : 'Gasto Efetivo (Líquido)'}
                    </CardTitle>
                    <div className="rounded-md bg-rose-500/10 p-1.5 text-rose-600">
                        <TrendingDown className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent className="space-y-1">
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                        {formatCentsToBRL(displayedExpenseCents)}
                    </p>
                    {isCashFlow ? (
                        <span className="text-xs text-muted-foreground">
                            Faturas: {formatCentsToBRL(cashFlow.invoicesGrossTotalCents)}
                        </span>
                    ) : (
                        <MomBadge
                            diffPercent={comparisonWithPreviousMonth.netExpenseDiffPercent}
                            invertColors
                        />
                    )}
                </CardContent>
            </Card>

            {/* 3. Reembolsos / Terceiros */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        Abatimentos de Terceiros
                    </CardTitle>
                    <div className="rounded-md bg-sky-500/10 p-1.5 text-sky-600">
                        <HandCoins className="h-4 w-4" />
                    </div>
                </CardHeader>
                <CardContent className="space-y-1">
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                        {formatCentsToBRL(kpis.reimbursableExpenseCents)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {isCashFlow
                            ? `Pendentes: ${formatCentsToBRL(kpis.reimbursementsPendingCents)}`
                            : `Gasto bruto: ${formatCentsToBRL(kpis.grossExpenseCents)}`}
                    </p>
                </CardContent>
            </Card>

            {/* 4. Saldo + Taxa de Poupança */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        {isCashFlow ? 'Saldo Projetado (Caixa)' : 'Saldo Líquido'}
                    </CardTitle>
                    <div className="rounded-md bg-primary/10 p-1.5 text-primary">
                        {isCashFlow ? (
                            <Wallet className="h-4 w-4" />
                        ) : (
                            <PiggyBank className="h-4 w-4" />
                        )}
                    </div>
                </CardHeader>
                <CardContent className="space-y-1">
                    <p
                        className={cn(
                            'text-2xl font-bold tracking-tight tabular-nums',
                            displayedBalanceCents < 0 ? 'text-rose-600' : 'text-emerald-600',
                        )}
                    >
                        {formatCentsToBRL(displayedBalanceCents)}
                    </p>
                    <div className="flex items-center gap-2">
                        {isCashFlow ? (
                            <span className="text-xs text-muted-foreground">
                                Sem reembolsos:{' '}
                                {formatCentsToBRL(
                                    cashFlow.projectedCashBalanceWithoutReimbursementsCents,
                                )}
                            </span>
                        ) : kpis.savingsRatePercent !== null ? (
                            <Badge variant="secondary" className="text-xs font-normal">
                                Poupança: {kpis.savingsRatePercent.toFixed(1)}%
                            </Badge>
                        ) : (
                            <span className="text-xs text-muted-foreground">
                                Sem receitas no período
                            </span>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}