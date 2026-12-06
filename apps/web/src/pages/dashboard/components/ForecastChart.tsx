import { CalendarRange, Sparkles } from 'lucide-react';
import {
    Bar,
    CartesianGrid,
    ComposedChart,
    Legend,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    formatCentsCompact,
    formatCentsToBRL,
    formatShortYearMonth,
} from '@/lib/format';
import type {
    DashboardForecastResponse,
    ForecastMonthItem,
} from '@/types/dashboard';

interface ForecastChartProps {
    data?: DashboardForecastResponse;
    isLoading: boolean;
    includeVariableRecurring: boolean;
    onToggleVariableRecurring: () => void;
}

interface ChartRow {
    label: string;
    referenceMonth: string;
    incomeTotal: number;
    expensesNet: number;
    projectedBalance: number;
    raw: ForecastMonthItem;
}

interface ForecastTooltipProps {
    active?: boolean;
    payload?: Array<{
        payload: ChartRow;
    }>;
}

function ForecastTooltip({ active, payload }: ForecastTooltipProps) {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    const { raw } = row;

    return (
        <div className="w-64 rounded-lg border bg-popover p-3 text-xs shadow-md">
            <p className="mb-2 font-semibold">{row.label}</p>
            <div className="space-y-1 tabular-nums">
                <div className="flex justify-between">
                    <span className="text-emerald-600">Receitas totais</span>
                    <span className="font-medium">
                        {formatCentsToBRL(raw.income.totalCents)}
                    </span>
                </div>
                <div className="flex justify-between">
                    <span className="text-rose-600">Despesas líquidas</span>
                    <span className="font-medium">
                        {formatCentsToBRL(raw.expenses.totalNetCents)}
                    </span>
                </div>
                <div className="flex justify-between pl-2 text-[11px] text-muted-foreground">
                    <span>• Parcelas</span>
                    <span>{formatCentsToBRL(raw.expenses.installmentsNetCents)}</span>
                </div>
                <div className="flex justify-between pl-2 text-[11px] text-muted-foreground">
                    <span>• Recorrências projetadas</span>
                    <span>
                        {formatCentsToBRL(raw.expenses.projectedRecurringTotalCents)}
                    </span>
                </div>
                <div className="mt-1.5 flex justify-between border-t pt-1.5 font-semibold">
                    <span>Saldo projetado</span>
                    <span
                        className={
                            raw.projectedNetBalanceCents < 0 ? 'text-rose-600' : 'text-primary'
                        }
                    >
                        {formatCentsToBRL(raw.projectedNetBalanceCents)}
                    </span>
                </div>

                {raw.freedFromPreviousMonthNetCents > 0 && (
                    <div className="mt-1.5 rounded bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-700">
                        Folga de parcelas encerradas:{' '}
                        <strong>
                            +{formatCentsToBRL(raw.freedFromPreviousMonthNetCents)}
                        </strong>
                    </div>
                )}
            </div>
        </div>
    );
}

export function ForecastChart({
    data,
    isLoading,
    includeVariableRecurring,
    onToggleVariableRecurring,
}: ForecastChartProps) {
    const chartData: ChartRow[] = (data?.months ?? []).map((item) => ({
        label: formatShortYearMonth(item.label),
        referenceMonth: item.label,
        incomeTotal: item.income.totalCents,
        expensesNet: item.expenses.totalNetCents,
        projectedBalance: item.projectedNetBalanceCents,
        raw: item,
    }));

    const monthsWithEndingInstallments = (data?.months ?? []).filter(
        (m) => m.endingInstallments.length > 0,
    );

    const totalFreedNetCents =
        data?.horizonSummary.totalFreedByEndingInstallmentsNetCents ?? 0;

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle className="text-base">
                        Projeção Financeira (6 meses)
                    </CardTitle>
                    <CardDescription>
                        Combina parcelas futuras, lançamentos confirmados e recorrências
                        ativas sem dupla contagem.
                    </CardDescription>
                </div>

                <Button
                    type="button"
                    variant={includeVariableRecurring ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={onToggleVariableRecurring}
                    className="self-start sm:self-auto"
                >
                    Variáveis estimadas: {includeVariableRecurring ? 'Ligadas' : 'Ocultas'}
                </Button>
            </CardHeader>

            <CardContent className="space-y-4">
                {isLoading ? (
                    <Skeleton className="h-72 w-full" />
                ) : chartData.length === 0 ? (
                    <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
                        <CalendarRange className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium">
                            Sem dados suficientes para projeção
                        </p>
                    </div>
                ) : (
                    <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart
                                data={chartData}
                                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    className="stroke-border"
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    fontSize={12}
                                />
                                <YAxis
                                    tickFormatter={(value: number) => formatCentsCompact(value)}
                                    tickLine={false}
                                    axisLine={false}
                                    fontSize={12}
                                    width={72}
                                />
                                <Tooltip content={<ForecastTooltip />} />
                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                                <Bar
                                    dataKey="incomeTotal"
                                    name="Receitas"
                                    fill="#10b981"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={32}
                                />
                                <Bar
                                    dataKey="expensesNet"
                                    name="Despesas líquidas"
                                    fill="#f43f5e"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={32}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="projectedBalance"
                                    name="Saldo projetado"
                                    stroke="#3b82f6"
                                    strokeWidth={2.5}
                                    dot={{ r: 3.5 }}
                                    activeDot={{ r: 5 }}
                                />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {/* Destaque de alívio de parcelamentos */}
                {!isLoading && monthsWithEndingInstallments.length > 0 && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                                <Sparkles className="h-4 w-4" />
                                <span>Alívio de parcelamentos no horizonte</span>
                            </div>
                            {totalFreedNetCents > 0 && (
                                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                                    +{formatCentsToBRL(totalFreedNetCents)}/mês liberados
                                </Badge>
                            )}
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-2">
                            {monthsWithEndingInstallments.map((monthItem) =>
                                monthItem.endingInstallments.map((inst, idx) => {
                                    const amountCents =
                                        inst.amountNetCents ??
                                        inst.netAmountCents ??
                                        inst.amountGrossCents ??
                                        inst.grossAmountCents;

                                    return (
                                        <div
                                            key={`${monthItem.label}-${inst.installmentGroupId ?? idx}`}
                                            className="rounded-md border bg-background px-2.5 py-1.5 text-xs"
                                        >
                                            <span className="font-medium">{inst.description}</span>
                                            <span className="text-muted-foreground">
                                                {' '}
                                                termina em {formatShortYearMonth(monthItem.label)}
                                            </span>
                                            {amountCents !== undefined && (
                                                <span className="ml-1.5 font-semibold text-emerald-600 tabular-nums">
                                                    ({formatCentsToBRL(amountCents)}/mês)
                                                </span>
                                            )}
                                        </div>
                                    );
                                }),
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}