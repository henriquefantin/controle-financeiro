import { useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePeriod } from '@/contexts/PeriodContext';
import {
    useDashboardForecast,
    useDashboardSummary,
} from '@/hooks/useDashboard';
import { formatMonthYear } from '@/lib/format';
import { BudgetsAndAlertsSection } from './components/BudgetsAndAlertsSection';
import { CategoryExpensesChart } from './components/CategoryExpensesChart';
import { ForecastChart } from './components/ForecastChart';
import { KpiCards } from './components/KpiCards';

export function DashboardPage() {
    const { year, month, monthParam } = usePeriod();
    const [viewMode, setViewMode] = useState<'accrual' | 'cashflow'>('accrual');
    const [includeVariableRecurring, setIncludeVariableRecurring] =
        useState(true);

    const summaryQuery = useDashboardSummary(year, month);
    const forecastQuery = useDashboardForecast({
        months: 6,
        startMonth: monthParam,
        includeVariableRecurring,
    });

    const hasError = summaryQuery.isError || forecastQuery.isError;

    function handleRetry() {
        void summaryQuery.refetch();
        void forecastQuery.refetch();
    }

    return (
        <div className="space-y-6">
            {/* Cabeçalho contextual + alternância Competência vs. Fluxo de Caixa */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight">
                        Visão Geral — {formatMonthYear(year, month)}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Acompanhe receitas, gasto efetivo líquido, orçamentos e projeção dos
                        próximos 6 meses.
                    </p>
                </div>

                <Tabs
                    value={viewMode}
                    onValueChange={(value) =>
                        setViewMode(value as 'accrual' | 'cashflow')
                    }
                >
                    <TabsList>
                        <TabsTrigger value="accrual">Competência</TabsTrigger>
                        <TabsTrigger value="cashflow">Fluxo de Caixa</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            {/* Aviso de erro recuperável */}
            {hasError && (
                <Card className="border-destructive/40 bg-destructive/5">
                    <CardContent className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-2 text-sm text-destructive">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>
                                Não foi possível carregar todos os dados do dashboard. Verifique
                                se a API está em execução.
                            </span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleRetry}
                        >
                            <RefreshCw className="mr-2 h-3.5 w-3.5" />
                            Tentar novamente
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* 1. KPIs */}
            <KpiCards
                data={summaryQuery.data}
                isLoading={summaryQuery.isLoading}
                viewMode={viewMode}
            />

            {/* 2. Gráficos principais */}
            <div className="grid gap-4 xl:grid-cols-5">
                <div className="xl:col-span-3">
                    <ForecastChart
                        data={forecastQuery.data}
                        isLoading={forecastQuery.isLoading}
                        includeVariableRecurring={includeVariableRecurring}
                        onToggleVariableRecurring={() =>
                            setIncludeVariableRecurring((prev) => !prev)
                        }
                    />
                </div>
                <div className="xl:col-span-2">
                    <CategoryExpensesChart
                        categories={summaryQuery.data?.byCategory}
                        totalNetExpenseCents={summaryQuery.data?.kpis.netExpenseCents}
                        isLoading={summaryQuery.isLoading}
                    />
                </div>
            </div>

            {/* 3. Orçamentos e Alertas */}
            <BudgetsAndAlertsSection
                budgetsOverview={summaryQuery.data?.budgetsOverview}
                cancelReminders={summaryQuery.data?.alerts?.cancelReminders}
                isLoading={summaryQuery.isLoading}
            />
        </div>
    );
}