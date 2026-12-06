import { useMemo, useState } from 'react';
import {
    AlertCircle,
    Copy,
    Plus,
    RefreshCw,
    RotateCcw,
    Target,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { usePeriod } from '@/contexts/PeriodContext';
import { useBudgets, useDeleteBudget } from '@/hooks/useBudgets';
import { useCategories } from '@/hooks/useCategories';
import type { BudgetItem, BudgetStatus } from '@/types/budget';
import { BudgetCard } from './components/BudgetCard';
import { BudgetFormModal } from './components/BudgetFormModal';
import { BudgetSummaryCards } from './components/BudgetSummaryCards';
import { CopyBudgetsModal } from './components/CopyBudgetsModal';
import { BUDGET_STATUS_LABELS, formatMonthYearLabel } from './constants';

type StatusFilter = 'ALL' | BudgetStatus;

export function BudgetsPage() {
    const { year, month } = usePeriod();

    const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingBudget, setEditingBudget] = useState<BudgetItem | null>(null);
    const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
    const [budgetToDelete, setBudgetToDelete] = useState<BudgetItem | null>(null);

    const { data: categoriesData } = useCategories({
        includeArchived: false,
        type: 'EXPENSE',
    });
    const expenseCategories = useMemo(
        () => categoriesData ?? [],
        [categoriesData],
    );

    const { data, isLoading, isError, refetch } = useBudgets({
        year,
        month,
        ...(categoryFilter !== 'ALL' && { categoryId: categoryFilter }),
    });

    const deleteMutation = useDeleteBudget();

    const allBudgets = useMemo(() => data?.budgets ?? [], [data]);

    const wholeCategoryIds = useMemo(
        () =>
            new Set(
                allBudgets
                    .filter((item) => item.subcategoryId === null)
                    .map((item) => item.categoryId),
            ),
        [allBudgets],
    );

    const filteredBudgets = useMemo(() => {
        if (statusFilter === 'ALL') return allBudgets;
        return allBudgets.filter((item) => item.status === statusFilter);
    }, [allBudgets, statusFilter]);

    const selectedCategoryFilterLabel = useMemo(() => {
        if (categoryFilter === 'ALL') return 'Todas as categorias';
        return (
            expenseCategories.find((c) => c.id === categoryFilter)?.name ??
            'Todas as categorias'
        );
    }, [categoryFilter, expenseCategories]);

    const selectedStatusFilterLabel =
        statusFilter === 'ALL'
            ? 'Todos os status'
            : BUDGET_STATUS_LABELS[statusFilter];

    const hasActiveFilters = categoryFilter !== 'ALL' || statusFilter !== 'ALL';

    function handleOpenCreate() {
        setEditingBudget(null);
        setIsFormOpen(true);
    }

    function handleOpenEdit(budget: BudgetItem) {
        setEditingBudget(budget);
        setIsFormOpen(true);
    }

    async function handleConfirmDelete() {
        if (!budgetToDelete) return;

        try {
            await deleteMutation.mutateAsync(budgetToDelete.id);
            setBudgetToDelete(null);
        } catch {
            // Toast de erro já exibido pelo hook useDeleteBudget
        }
    }

    return (
        <div className="space-y-6">
            {/* Cabeçalho */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Orçamentos</h1>
                    <p className="text-sm text-muted-foreground">
                        Previsto vs. realizado (gasto líquido) para{' '}
                        <span className="font-medium text-foreground">
                            {formatMonthYearLabel(year, month)}
                        </span>
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCopyModalOpen(true)}
                    >
                        <Copy className="mr-2 h-4 w-4" />
                        Copiar de outro mês
                    </Button>

                    <Button type="button" onClick={handleOpenCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Novo orçamento
                    </Button>
                </div>
            </div>

            {/* Cards de resumo */}
            <BudgetSummaryCards summary={data?.summary} isLoading={isLoading} />

            {/* Barra de filtros */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                    value={categoryFilter}
                    onValueChange={(value) => {
                        if (value !== null) setCategoryFilter(value);
                    }}
                >
                    <SelectTrigger className="w-full min-w-0">
                        <SelectValue placeholder="Filtrar por categoria">
                            {selectedCategoryFilterLabel}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">Todas as categorias</SelectItem>
                        {expenseCategories.map((category) => (
                            <SelectItem key={category.id} value={category.id}>
                                <span className="flex items-center gap-2">
                                    <span
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{ backgroundColor: category.color }}
                                    />
                                    <span>{category.name}</span>
                                </span>
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select
                    value={statusFilter}
                    onValueChange={(value) => {
                        if (value !== null) setStatusFilter(value as StatusFilter);
                    }}
                >
                    <SelectTrigger className="w-full min-w-0">
                        <SelectValue placeholder="Filtrar por status">
                            {selectedStatusFilterLabel}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">Todos os status</SelectItem>
                        <SelectItem value="EXCEEDED">
                            {BUDGET_STATUS_LABELS.EXCEEDED}
                        </SelectItem>
                        <SelectItem value="WARNING">
                            {BUDGET_STATUS_LABELS.WARNING}
                        </SelectItem>
                        <SelectItem value="ON_TRACK">
                            {BUDGET_STATUS_LABELS.ON_TRACK}
                        </SelectItem>
                    </SelectContent>
                </Select>

                {hasActiveFilters && (
                    <div className="flex items-center">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setCategoryFilter('ALL');
                                setStatusFilter('ALL');
                            }}
                        >
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                            Limpar filtros
                        </Button>
                    </div>
                )}
            </div>

            {/* Estado de erro */}
            {isError && (
                <Card className="border-rose-200 dark:border-rose-900">
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                        <AlertCircle className="h-8 w-8 text-rose-500" />
                        <div className="space-y-1">
                            <p className="font-semibold">
                                Não foi possível carregar os orçamentos
                            </p>
                            <p className="text-sm text-muted-foreground">
                                Verifique se a API está em execução e tente novamente.
                            </p>
                        </div>
                        <Button type="button" variant="outline" onClick={() => refetch()}>
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Tentar novamente
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Estado de carregamento */}
            {isLoading && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, index) => (
                        <Card key={index}>
                            <CardContent className="space-y-4 p-5">
                                <div className="flex items-center justify-between">
                                    <Skeleton className="h-5 w-36" />
                                    <Skeleton className="h-5 w-20" />
                                </div>
                                <Skeleton className="h-2.5 w-full" />
                                <div className="flex justify-between">
                                    <Skeleton className="h-4 w-28" />
                                    <Skeleton className="h-4 w-20" />
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Estado vazio */}
            {!isLoading && !isError && filteredBudgets.length === 0 && (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                            <Target className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <div className="max-w-md space-y-1">
                            <p className="font-semibold">
                                {allBudgets.length === 0
                                    ? `Nenhum orçamento definido para ${formatMonthYearLabel(year, month)}`
                                    : 'Nenhum orçamento encontrado com os filtros aplicados'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {allBudgets.length === 0
                                    ? 'Defina tetos mensais por categoria ou copie os valores do mês anterior para começar.'
                                    : 'Tente alterar ou limpar os filtros selecionados acima.'}
                            </p>
                        </div>
                        {allBudgets.length === 0 && (
                            <div className="mt-1 flex flex-wrap justify-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsCopyModalOpen(true)}
                                >
                                    <Copy className="mr-2 h-4 w-4" />
                                    Copiar do mês anterior
                                </Button>
                                <Button type="button" onClick={handleOpenCreate}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Criar primeiro orçamento
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Grid de Orçamentos */}
            {!isLoading && !isError && filteredBudgets.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredBudgets.map((budget) => (
                        <BudgetCard
                            key={budget.id}
                            budget={budget}
                            isNestedInsideWholeCategory={
                                budget.subcategoryId !== null &&
                                wholeCategoryIds.has(budget.categoryId)
                            }
                            onEdit={handleOpenEdit}
                            onDelete={setBudgetToDelete}
                        />
                    ))}
                </div>
            )}

            {/* Modais */}
            <BudgetFormModal
                open={isFormOpen}
                onOpenChange={setIsFormOpen}
                year={year}
                month={month}
                categories={expenseCategories}
                editingBudget={editingBudget}
            />

            <CopyBudgetsModal
                open={isCopyModalOpen}
                onOpenChange={setIsCopyModalOpen}
                targetYear={year}
                targetMonth={month}
            />

            <ConfirmDialog
                open={Boolean(budgetToDelete)}
                onOpenChange={(open) => {
                    if (!open) setBudgetToDelete(null);
                }}
                variant="destructive"
                title="Excluir orçamento"
                description={
                    budgetToDelete && (
                        <span>
                            Deseja remover o teto de{' '}
                            <strong className="text-foreground">
                                {budgetToDelete.category.name}
                                {budgetToDelete.subcategory
                                    ? ` > ${budgetToDelete.subcategory.name}`
                                    : ''}
                            </strong>{' '}
                            em {formatMonthYearLabel(year, month)}? Os lançamentos do mês não
                            serão afetados.
                        </span>
                    )
                }
                confirmLabel="Excluir orçamento"
                isLoading={deleteMutation.isPending}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
}