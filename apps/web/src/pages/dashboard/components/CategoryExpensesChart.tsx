import { useState } from 'react';
import { ChevronDown, ChevronRight, PieChart as PieIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCentsToBRL } from '@/lib/format';
import type { DashboardCategoryItem } from '@/types/dashboard';

interface CategoryExpensesChartProps {
    categories?: DashboardCategoryItem[];
    totalNetExpenseCents?: number;
    isLoading: boolean;
}

interface PieTooltipProps {
    active?: boolean;
    payload?: Array<{
        payload: DashboardCategoryItem;
    }>;
}

function CategoryTooltip({ active, payload }: PieTooltipProps) {
    if (!active || !payload?.length) return null;
    const item = payload[0].payload;

    return (
        <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
            <div className="flex items-center gap-2 font-medium">
                <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                />
                <span>{item.name}</span>
            </div>
            <p className="mt-1 font-semibold tabular-nums">
                {formatCentsToBRL(item.netAmountCents)}{' '}
                <span className="font-normal text-muted-foreground">
                    ({item.sharePercent.toFixed(1)}%)
                </span>
            </p>
        </div>
    );
}

export function CategoryExpensesChart({
    categories = [],
    totalNetExpenseCents = 0,
    isLoading,
}: CategoryExpensesChartProps) {
    const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(
        null,
    );

    const visibleCategories = categories.filter((cat) => cat.netAmountCents > 0);

    return (
        <Card className="flex flex-col">
            <CardHeader>
                <CardTitle className="text-base">Despesas por Categoria</CardTitle>
                <CardDescription>
                    Gasto efetivo líquido (já abatendo reembolsos). Clique para ver
                    subcategorias.
                </CardDescription>
            </CardHeader>

            <CardContent className="flex-1">
                {isLoading ? (
                    <div className="grid gap-6 md:grid-cols-2">
                        <div className="flex items-center justify-center">
                            <Skeleton className="h-52 w-52 rounded-full" />
                        </div>
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <Skeleton key={i} className="h-9 w-full" />
                            ))}
                        </div>
                    </div>
                ) : visibleCategories.length === 0 ? (
                    <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                        <PieIcon className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium">
                            Nenhuma despesa efetiva neste mês
                        </p>
                        <p className="text-xs">
                            Os lançamentos de despesa aparecerão distribuídos aqui.
                        </p>
                    </div>
                ) : (
                    <div className="grid items-center gap-6 md:grid-cols-[220px_1fr]">
                        {/* Rosca */}
                        <div className="relative h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={visibleCategories}
                                        dataKey="netAmountCents"
                                        nameKey="name"
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={62}
                                        outerRadius={92}
                                        paddingAngle={2}
                                        strokeWidth={0}
                                    >
                                        {visibleCategories.map((entry) => (
                                            <Cell key={entry.categoryId} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<CategoryTooltip />} />
                                </PieChart>
                            </ResponsiveContainer>

                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                                <span className="text-[11px] text-muted-foreground">
                                    Total líquido
                                </span>
                                <span className="text-sm font-bold tabular-nums">
                                    {formatCentsToBRL(totalNetExpenseCents)}
                                </span>
                            </div>
                        </div>

                        {/* Lista + Subcategorias */}
                        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                            {visibleCategories.map((cat) => {
                                const isExpanded = expandedCategoryId === cat.categoryId;
                                const hasSubcategories = cat.subcategories.length > 0;

                                return (
                                    <div
                                        key={cat.categoryId}
                                        className="rounded-lg border bg-card/50"
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setExpandedCategoryId(
                                                    isExpanded ? null : cat.categoryId,
                                                )
                                            }
                                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60"
                                        >
                                            <div className="flex min-w-0 items-center gap-2">
                                                {hasSubcategories ? (
                                                    isExpanded ? (
                                                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                    ) : (
                                                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                                    )
                                                ) : (
                                                    <span className="w-3.5 shrink-0" />
                                                )}
                                                <span
                                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                    style={{ backgroundColor: cat.color }}
                                                />
                                                <span className="truncate font-medium">{cat.name}</span>
                                            </div>

                                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                                                <span className="text-xs text-muted-foreground">
                                                    {cat.sharePercent.toFixed(1)}%
                                                </span>
                                                <span className="font-semibold">
                                                    {formatCentsToBRL(cat.netAmountCents)}
                                                </span>
                                            </div>
                                        </button>

                                        {isExpanded && hasSubcategories && (
                                            <div className="space-y-1 border-t bg-muted/25 px-3 py-2">
                                                {cat.subcategories.map((sub) => (
                                                    <div
                                                        key={sub.subcategoryId ?? sub.name}
                                                        className="flex items-center justify-between pl-6 text-xs"
                                                    >
                                                        <span className="truncate text-muted-foreground">
                                                            {sub.name}
                                                        </span>
                                                        <span className="font-medium tabular-nums">
                                                            {formatCentsToBRL(sub.netAmountCents)}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}