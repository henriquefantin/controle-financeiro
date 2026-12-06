import { AlertTriangle, BellRing, CheckCircle2, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCentsToBRL, formatDateOnlyToBR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    BudgetStatus,
    DashboardBudgetsOverview,
    DashboardCancelReminder,
} from '@/types/dashboard';

interface BudgetsAndAlertsSectionProps {
    budgetsOverview?: DashboardBudgetsOverview;
    cancelReminders?: DashboardCancelReminder[];
    isLoading: boolean;
}

const STATUS_META: Record<
    BudgetStatus,
    { label: string; badgeClass: string; barClass: string; }
> = {
    ON_TRACK: {
        label: 'Dentro do teto',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/20',
        barClass: '[&_[data-slot=progress-indicator]]:bg-emerald-500',
    },
    WARNING: {
        label: 'Atenção',
        badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-500/20',
        barClass: '[&_[data-slot=progress-indicator]]:bg-amber-500',
    },
    EXCEEDED: {
        label: 'Estourado',
        badgeClass: 'bg-rose-500/15 text-rose-700 border-rose-500/20',
        barClass: '[&_[data-slot=progress-indicator]]:bg-rose-500',
    },
};

export function BudgetsAndAlertsSection({
    budgetsOverview,
    cancelReminders = [],
    isLoading,
}: BudgetsAndAlertsSectionProps) {
    const topAlerts = budgetsOverview?.topAlerts ?? [];

    return (
        <div className="grid gap-4 lg:grid-cols-2">
            {/* Card 1: Orçamentos do mês */}
            <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                    <div>
                        <CardTitle className="text-base">Orçamentos do Mês</CardTitle>
                        <CardDescription>
                            Previsto vs. realizado (gasto líquido por categoria).
                        </CardDescription>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        nativeButton={false}
                        render={<Link to="/budgets" />}
                    >
                        Ver todos
                    </Button>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                    {isLoading ? (
                        <div className="space-y-4">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <div key={i} className="space-y-2">
                                    <Skeleton className="h-4 w-40" />
                                    <Skeleton className="h-2 w-full" />
                                </div>
                            ))}
                        </div>
                    ) : !budgetsOverview || budgetsOverview.budgetsCount === 0 ? (
                        <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                            <Target className="h-7 w-7 opacity-40" />
                            <p className="text-sm font-medium">
                                Nenhum orçamento definido neste mês
                            </p>
                            <p className="text-xs">
                                Defina tetos mensais para acompanhar categorias críticas como
                                Alimentação.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <Badge variant="outline">
                                    Geral: {budgetsOverview.overallUsagePercent.toFixed(1)}%
                                </Badge>
                                {budgetsOverview.exceededCount > 0 && (
                                    <Badge className={STATUS_META.EXCEEDED.badgeClass}>
                                        {budgetsOverview.exceededCount} estourado(s)
                                    </Badge>
                                )}
                                {budgetsOverview.warningCount > 0 && (
                                    <Badge className={STATUS_META.WARNING.badgeClass}>
                                        {budgetsOverview.warningCount} em atenção
                                    </Badge>
                                )}
                            </div>

                            <div className="space-y-3.5">
                                {topAlerts.map((budget) => {
                                    const meta = STATUS_META[budget.status];

                                    return (
                                        <div key={budget.id} className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2 text-sm">
                                                <div className="min-w-0">
                                                    <span className="truncate font-medium">
                                                        {budget.categoryName}
                                                    </span>
                                                    {budget.subcategoryName && (
                                                        <span className="text-muted-foreground">
                                                            {' '}
                                                            › {budget.subcategoryName}
                                                        </span>
                                                    )}
                                                </div>
                                                <Badge
                                                    variant="outline"
                                                    className={cn('shrink-0 text-[11px]', meta.badgeClass)}
                                                >
                                                    {budget.usagePercent.toFixed(0)}%
                                                </Badge>
                                            </div>

                                            <Progress
                                                value={Math.min(100, Math.max(0, budget.usagePercent))}
                                                className={cn('h-2', meta.barClass)}
                                            />

                                            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                                                <span>
                                                    Gasto: {formatCentsToBRL(budget.actualAmountCents)}
                                                </span>
                                                <span>
                                                    Teto: {formatCentsToBRL(budget.plannedAmountCents)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Card 2: Lembretes de cancelamento de assinaturas */}
            <Card className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                    <div>
                        <CardTitle className="text-base">Alertas de Assinaturas</CardTitle>
                        <CardDescription>
                            Lembretes de cancelamento programados em recorrências ativas.
                        </CardDescription>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        nativeButton={false}
                        render={<Link to="/recurring" />}
                    >
                        Gerenciar
                    </Button>
                </CardHeader>

                <CardContent className="flex-1">
                    {isLoading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <Skeleton key={i} className="h-14 w-full" />
                            ))}
                        </div>
                    ) : cancelReminders.length === 0 ? (
                        <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                            <CheckCircle2 className="h-7 w-7 text-emerald-500/60" />
                            <p className="text-sm font-medium">
                                Nenhum lembrete de cancelamento próximo
                            </p>
                            <p className="text-xs">
                                Assinaturas com data de revisão aparecerão destacadas aqui.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {cancelReminders.map((reminder) => {
                                const isUrgent =
                                    reminder.daysUntilReminder <= 3 ||
                                    reminder.urgency === 'OVERDUE' ||
                                    reminder.urgency === 'TODAY';

                                return (
                                    <div
                                        key={reminder.ruleId}
                                        className={cn(
                                            'flex items-center justify-between gap-3 rounded-lg border p-3',
                                            isUrgent
                                                ? 'border-rose-500/30 bg-rose-500/5'
                                                : 'border-amber-500/30 bg-amber-500/5',
                                        )}
                                    >
                                        <div className="flex min-w-0 items-start gap-2.5">
                                            {isUrgent ? (
                                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                                            ) : (
                                                <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                            )}
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">
                                                    {reminder.description}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Revisar até{' '}
                                                    {formatDateOnlyToBR(reminder.cancelReminderDate)} (
                                                    {reminder.daysUntilReminder < 0
                                                        ? `${Math.abs(reminder.daysUntilReminder)} dia(s) atrasado`
                                                        : reminder.daysUntilReminder === 0
                                                            ? 'vence hoje'
                                                            : `em ${reminder.daysUntilReminder} dia(s)`}
                                                    )
                                                </p>
                                            </div>
                                        </div>

                                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                                            {formatCentsToBRL(reminder.expectedAmountCents)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}