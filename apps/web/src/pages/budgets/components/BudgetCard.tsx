import { useState } from 'react';
import {
    ChevronDown,
    ChevronUp,
    Pencil,
    Receipt,
    Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatCurrency } from '@/lib/format';
import type { BudgetItem, BudgetStatus } from '@/types/budget';
import { BUDGET_STATUS_LABELS } from '../constants';

interface BudgetCardProps {
    budget: BudgetItem;
    isNestedInsideWholeCategory: boolean;
    onEdit: (budget: BudgetItem) => void;
    onDelete: (budget: BudgetItem) => void;
}

const STATUS_STYLES: Record<
    BudgetStatus,
    { badge: string; bar: string; percentText: string; }
> = {
    ON_TRACK: {
        badge:
            'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-400',
        bar: 'bg-emerald-500',
        percentText: 'text-emerald-600',
    },
    WARNING: {
        badge:
            'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-400',
        bar: 'bg-amber-500',
        percentText: 'text-amber-600',
    },
    EXCEEDED: {
        badge:
            'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-400',
        bar: 'bg-rose-500',
        percentText: 'text-rose-600',
    },
};

export function BudgetCard({
    budget,
    isNestedInsideWholeCategory,
    onEdit,
    onDelete,
}: BudgetCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    const style = STATUS_STYLES[budget.status];
    const barWidth = Math.min(100, Math.max(0, budget.usagePercent));
    const isExceeded = budget.status === 'EXCEEDED';
    const hasBreakdown =
        budget.subcategoryId === null && budget.subcategoryBreakdown.length > 0;

    return (
        <Card className="flex flex-col justify-between transition-shadow hover:shadow-sm">
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                            <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{ backgroundColor: budget.category.color }}
                            />
                            <h3 className="truncate text-base font-semibold">
                                {budget.category.name}
                            </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {budget.subcategory ? (
                                <Badge variant="secondary" className="text-xs font-normal">
                                    Subcategoria: {budget.subcategory.name}
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-xs font-normal">
                                    Categoria inteira
                                </Badge>
                            )}

                            {isNestedInsideWholeCategory && (
                                <Badge
                                    variant="outline"
                                    className="border-dashed text-[11px] font-normal text-muted-foreground"
                                    title="Este valor já está contemplado no teto geral da categoria e não é somado duas vezes nos totais."
                                >
                                    Sub-teto (sem dupla contagem)
                                </Badge>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                        <Badge variant="outline" className={style.badge}>
                            {BUDGET_STATUS_LABELS[budget.status]}
                        </Badge>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {/* Barra de progresso e percentual */}
                <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                        <span className="font-semibold">
                            {formatCurrency(budget.actualAmountCents)}
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                                de {formatCurrency(budget.plannedAmountCents)}
                            </span>
                        </span>
                        <span className={`text-sm font-bold ${style.percentText}`}>
                            {budget.usagePercent.toFixed(1).replace('.', ',')}%
                        </span>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                            className={`h-full rounded-full transition-all ${style.bar}`}
                            style={{ width: `${barWidth}%` }}
                        />
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                            {isExceeded ? (
                                <span className="font-medium text-rose-600">
                                    Excedeu em {formatCurrency(budget.exceededAmountCents)}
                                </span>
                            ) : (
                                <span>
                                    Restam{' '}
                                    <strong className="text-foreground">
                                        {formatCurrency(budget.remainingAmountCents)}
                                    </strong>
                                </span>
                            )}
                        </span>

                        <span className="flex items-center gap-1">
                            <Receipt className="h-3 w-3" />
                            {budget.transactionsCount}{' '}
                            {budget.transactionsCount === 1 ? 'despesa' : 'despesas'}
                        </span>
                    </div>
                </div>

                {/* Transparência de Bruto vs. Reembolsável */}
                {budget.reimbursableCents > 0 && (
                    <div className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        <div className="flex items-center justify-between">
                            <span>Gasto bruto</span>
                            <span>{formatCurrency(budget.grossSpentCents)}</span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-emerald-600">
                            <span>Abatimento reembolsável</span>
                            <span>− {formatCurrency(budget.reimbursableCents)}</span>
                        </div>
                    </div>
                )}

                {/* Breakdown expansível por subcategoria (apenas para teto de categoria inteira) */}
                {hasBreakdown && (
                    <div className="border-t pt-2.5">
                        <button
                            type="button"
                            onClick={() => setIsExpanded((prev) => !prev)}
                            className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                            <span>
                                Detalhamento por subcategoria (
                                {budget.subcategoryBreakdown.length})
                            </span>
                            {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                            ) : (
                                <ChevronDown className="h-4 w-4" />
                            )}
                        </button>

                        {isExpanded && (
                            <div className="mt-2.5 space-y-2">
                                {budget.subcategoryBreakdown.map((item) => {
                                    const shareOfPlanned =
                                        budget.plannedAmountCents > 0
                                            ? (item.actualAmountCents / budget.plannedAmountCents) *
                                            100
                                            : 0;

                                    return (
                                        <div
                                            key={item.subcategoryId ?? 'NONE'}
                                            className="rounded-md bg-muted/40 px-2.5 py-2 text-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="truncate font-medium">
                                                    {item.subcategoryName}
                                                </span>
                                                <span className="shrink-0 font-semibold">
                                                    {formatCurrency(item.actualAmountCents)}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex items-center justify-between text-[11px] text-muted-foreground">
                                                <span>
                                                    {item.transactionsCount}{' '}
                                                    {item.transactionsCount === 1
                                                        ? 'lançamento'
                                                        : 'lançamentos'}
                                                    {item.reimbursableCents > 0 &&
                                                        ` • −${formatCurrency(item.reimbursableCents)} reemb.`}
                                                </span>
                                                <span>
                                                    {shareOfPlanned.toFixed(1).replace('.', ',')}% do teto
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Ações */}
                <div className="flex items-center justify-end gap-2 border-t pt-3">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(budget)}
                    >
                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                        Editar teto
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40"
                        onClick={() => onDelete(budget)}
                    >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Excluir
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}