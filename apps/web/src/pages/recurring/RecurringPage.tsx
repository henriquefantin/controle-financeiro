import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    ArrowDownCircle,
    ArrowUpCircle,
    CalendarSync,
    Loader2,
    Plus,
    RotateCcw,
    Search,
    Sparkles,
    Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { usePeriod } from '@/contexts/PeriodContext';
import {
    useCreateRecurringRule,
    useDeleteRecurringRule,
    useGenerateRecurringTransactions,
    useRecurringAlerts,
    useRecurringRules,
    useUpdateRecurringRule,
    useUpdateRecurringRuleStatus,
} from '@/hooks/useRecurringRules';
import { listAccounts } from '@/services/accountService';
import { listCategories } from '@/services/categoryService';
import { listMerchants } from '@/services/merchantService';
import type {
    ListRecurringRulesParams,
    RecurringRule,
    RecurringRuleType,
} from '@/types/recurring';
import type { CostNature } from '@/types/transaction';
import { GenerateRecurringModal } from './components/GenerateRecurringModal';
import { RecurringAlertsBanner } from './components/RecurringAlertsBanner';
import { RecurringRuleFormModal } from './components/RecurringRuleFormModal';
import { RecurringRulesTable } from './components/RecurringRulesTable';
import {
    COST_NATURE_LABELS,
    formatCentsBRL,
    formatMonthLabel,
} from './recurringUtils';

const ALL = '__ALL__';

export function RecurringPage() {
    const { monthParam } = usePeriod();

    // Filtros
    const [searchInput, setSearchInput] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>(
        'ALL',
    );
    const [typeFilter, setTypeFilter] = useState<'ALL' | RecurringRuleType>(
        'ALL',
    );
    const [natureFilter, setNatureFilter] = useState<'ALL' | CostNature>('ALL');
    const [variableFilter, setVariableFilter] = useState<
        'ALL' | 'FIXED_VALUE' | 'VARIABLE_VALUE'
    >('ALL');
    const [accountFilter, setAccountFilter] = useState(ALL);
    const [categoryFilter, setCategoryFilter] = useState(ALL);
    const [alertsDaysAhead, setAlertsDaysAhead] = useState(30);

    // Modais
    const [formOpen, setFormOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
    const [generateOpen, setGenerateOpen] = useState(false);
    const [deletingRule, setDeletingRule] = useState<RecurringRule | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
        }, 300);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const queryParams = useMemo<ListRecurringRulesParams>(
        () => ({
            ...(statusFilter === 'ACTIVE' && { isActive: true }),
            ...(statusFilter === 'PAUSED' && { isActive: false }),
            ...(typeFilter !== 'ALL' && { type: typeFilter }),
            ...(natureFilter !== 'ALL' && { costNature: natureFilter }),
            ...(variableFilter === 'VARIABLE_VALUE' && { isVariableAmount: true }),
            ...(variableFilter === 'FIXED_VALUE' && { isVariableAmount: false }),
            ...(accountFilter !== ALL && { accountId: accountFilter }),
            ...(categoryFilter !== ALL && { categoryId: categoryFilter }),
            ...(debouncedSearch && { search: debouncedSearch }),
        }),
        [
            statusFilter,
            typeFilter,
            natureFilter,
            variableFilter,
            accountFilter,
            categoryFilter,
            debouncedSearch,
        ],
    );

    // Queries principais
    const rulesQuery = useRecurringRules(queryParams);
    const allActiveRulesQuery = useRecurringRules({ isActive: true });
    const alertsQuery = useRecurringAlerts({
        daysAhead: alertsDaysAhead,
        includeOverdue: true,
    });

    // Cadastros base para filtros e formulário
    const accountsQuery = useQuery({
        queryKey: ['accounts', 'list', { includeArchived: true }],
        queryFn: () => listAccounts({ includeArchived: true }),
    });

    const categoriesQuery = useQuery({
        queryKey: ['categories', 'list', { includeArchived: true }],
        queryFn: () => listCategories({ includeArchived: true }),
    });

    const merchantsQuery = useQuery({
        queryKey: ['merchants', 'list', { includeArchived: false }],
        queryFn: () => listMerchants({ includeArchived: false }),
    });

    // Mutations
    const createMutation = useCreateRecurringRule();
    const updateMutation = useUpdateRecurringRule();
    const statusMutation = useUpdateRecurringRuleStatus();
    const deleteMutation = useDeleteRecurringRule();
    const generateMutation = useGenerateRecurringTransactions();

    const rules = rulesQuery.data?.recurringRules ?? [];
    const summary = rulesQuery.data?.summary;
    const activeRules = allActiveRulesQuery.data?.recurringRules ?? [];
    const accounts = accountsQuery.data ?? [];
    const categories = categoriesQuery.data ?? [];
    const merchants = merchantsQuery.data ?? [];

    const hasActiveFilters =
        Boolean(searchInput.trim()) ||
        statusFilter !== 'ALL' ||
        typeFilter !== 'ALL' ||
        natureFilter !== 'ALL' ||
        variableFilter !== 'ALL' ||
        accountFilter !== ALL ||
        categoryFilter !== ALL;

    function handleClearFilters() {
        setSearchInput('');
        setDebouncedSearch('');
        setStatusFilter('ALL');
        setTypeFilter('ALL');
        setNatureFilter('ALL');
        setVariableFilter('ALL');
        setAccountFilter(ALL);
        setCategoryFilter(ALL);
    }

    function handleOpenCreate() {
        setEditingRule(null);
        setFormOpen(true);
    }

    function handleOpenEdit(rule: RecurringRule) {
        setEditingRule(rule);
        setFormOpen(true);
    }

    function handleToggleStatus(rule: RecurringRule) {
        statusMutation.mutate({
            id: rule.id,
            payload: { isActive: !rule.isActive },
        });
    }

    async function handleConfirmDelete() {
        if (!deletingRule) return;
        try {
            await deleteMutation.mutateAsync(deletingRule.id);
            setDeletingRule(null);
        } catch {
            // Toast já exibido pelo hook
        }
    }

    const statusLabel =
        statusFilter === 'ACTIVE'
            ? 'Apenas ativas'
            : statusFilter === 'PAUSED'
                ? 'Apenas pausadas'
                : 'Todos os status';

    const typeLabel =
        typeFilter === 'INCOME'
            ? 'Receitas'
            : typeFilter === 'EXPENSE'
                ? 'Despesas'
                : 'Todos os tipos';

    const natureLabel =
        natureFilter === 'ALL'
            ? 'Todas as naturezas'
            : COST_NATURE_LABELS[natureFilter];

    const variableLabel =
        variableFilter === 'VARIABLE_VALUE'
            ? 'Valor estimado'
            : variableFilter === 'FIXED_VALUE'
                ? 'Valor fixo'
                : 'Fixo e estimado';

    const accountLabel =
        accountFilter === ALL
            ? 'Todas as contas'
            : (accounts.find((a) => a.id === accountFilter)?.name ??
                'Todas as contas');

    const categoryLabel =
        categoryFilter === ALL
            ? 'Todas as categorias'
            : (categories.find((c) => c.id === categoryFilter)?.name ??
                'Todas as categorias');

    return (
        <div className="space-y-6">
            {/* Cabeçalho */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Recorrências e Assinaturas
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Contas fixas, consumo estimado, assinaturas com lembrete de
                        cancelamento e geração mensal idempotente.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setGenerateOpen(true)}
                    >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Gerar {formatMonthLabel(monthParam)}
                    </Button>
                    <Button type="button" onClick={handleOpenCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Nova recorrência
                    </Button>
                </div>
            </div>

            {/* Alertas de cancelamento */}
            <RecurringAlertsBanner
                alerts={alertsQuery.data?.alerts ?? []}
                daysAhead={alertsDaysAhead}
                isLoading={alertsQuery.isLoading}
                isTogglingStatus={statusMutation.isPending}
                onChangeDaysAhead={setAlertsDaysAhead}
                onEditRule={handleOpenEdit}
                onPauseRule={(rule) =>
                    statusMutation.mutate({
                        id: rule.id,
                        payload: { isActive: false },
                    })
                }
            />

            {/* Cards de resumo */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Regras ativas
                        </CardTitle>
                        <CalendarSync className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {rulesQuery.isLoading ? (
                            <Skeleton className="h-7 w-20" />
                        ) : (
                            <>
                                <div className="text-2xl font-bold">
                                    {summary?.activeCount ?? 0}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {summary?.inactiveCount ?? 0} pausada(s) no filtro atual
                                </p>
                            </>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Receitas previstas / mês
                        </CardTitle>
                        <ArrowUpCircle className="h-4 w-4 text-emerald-600" />
                    </CardHeader>
                    <CardContent>
                        {rulesQuery.isLoading ? (
                            <Skeleton className="h-7 w-32" />
                        ) : (
                            <div className="text-2xl font-bold text-emerald-600">
                                {formatCentsBRL(summary?.monthlyExpectedIncomeCents ?? 0)}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Despesas previstas / mês
                        </CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-rose-600" />
                    </CardHeader>
                    <CardContent>
                        {rulesQuery.isLoading ? (
                            <Skeleton className="h-7 w-32" />
                        ) : (
                            <div className="text-2xl font-bold text-rose-600">
                                {formatCentsBRL(summary?.monthlyExpectedExpenseCents ?? 0)}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Saldo recorrente / mês
                        </CardTitle>
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {rulesQuery.isLoading ? (
                            <Skeleton className="h-7 w-32" />
                        ) : (
                            <div
                                className={`text-2xl font-bold ${(summary?.monthlyExpectedNetCents ?? 0) >= 0
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
                                    }`}
                            >
                                {formatCentsBRL(summary?.monthlyExpectedNetCents ?? 0)}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Filtros */}
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="text-base">Filtros</CardTitle>
                            <CardDescription>
                                Refine por descrição, status, natureza, conta ou categoria.
                            </CardDescription>
                        </div>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleClearFilters}
                            >
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Limpar filtros
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="relative sm:col-span-2">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por descrição (ex.: Condomínio, Streaming, Salário)..."
                            className="pl-9"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                        />
                    </div>

                    <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            if (value) {
                                setStatusFilter(value as 'ALL' | 'ACTIVE' | 'PAUSED');
                            }
                        }}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{statusLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todos os status</SelectItem>
                            <SelectItem value="ACTIVE">Apenas ativas</SelectItem>
                            <SelectItem value="PAUSED">Apenas pausadas</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select
                        value={typeFilter}
                        onValueChange={(value) => {
                            if (value) setTypeFilter(value as 'ALL' | RecurringRuleType);
                        }}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{typeLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todos os tipos</SelectItem>
                            <SelectItem value="EXPENSE">Despesas</SelectItem>
                            <SelectItem value="INCOME">Receitas</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select
                        value={natureFilter}
                        onValueChange={(value) => {
                            if (value) setNatureFilter(value as 'ALL' | CostNature);
                        }}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{natureLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todas as naturezas</SelectItem>
                            <SelectItem value="FIXED">Fixo</SelectItem>
                            <SelectItem value="SUBSCRIPTION">Assinatura</SelectItem>
                            <SelectItem value="VARIABLE">Variável</SelectItem>
                            <SelectItem value="SEASONAL">Sazonal</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select
                        value={variableFilter}
                        onValueChange={(value) => {
                            if (value) {
                                setVariableFilter(
                                    value as 'ALL' | 'FIXED_VALUE' | 'VARIABLE_VALUE',
                                );
                            }
                        }}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{variableLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Fixo e estimado</SelectItem>
                            <SelectItem value="FIXED_VALUE">Valor fixo</SelectItem>
                            <SelectItem value="VARIABLE_VALUE">Valor estimado</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select
                        value={accountFilter}
                        onValueChange={(value) => setAccountFilter(value ?? ALL)}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{accountLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>Todas as contas</SelectItem>
                            {accounts.map((acc) => (
                                <SelectItem key={acc.id} value={acc.id}>
                                    {acc.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={categoryFilter}
                        onValueChange={(value) => setCategoryFilter(value ?? ALL)}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue>{categoryLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>Todas as categorias</SelectItem>
                            {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id}>
                                    {cat.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </CardContent>
            </Card>

            {/* Tabela de regras */}
            {rulesQuery.isLoading ? (
                <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                </div>
            ) : rulesQuery.isError ? (
                <Card className="border-destructive/40">
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                        <p className="font-medium text-destructive">
                            Não foi possível carregar as regras de recorrência.
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => rulesQuery.refetch()}
                        >
                            Tentar novamente
                        </Button>
                    </CardContent>
                </Card>
            ) : (
                <RecurringRulesTable
                    rules={rules}
                    isUpdatingStatus={statusMutation.isPending}
                    onEdit={handleOpenEdit}
                    onToggleStatus={handleToggleStatus}
                    onRequestDelete={setDeletingRule}
                />
            )}

            {/* Modal Criar / Editar */}
            <RecurringRuleFormModal
                open={formOpen}
                rule={editingRule}
                accounts={accounts}
                categories={categories}
                merchants={merchants}
                isSubmitting={createMutation.isPending || updateMutation.isPending}
                onOpenChange={setFormOpen}
                onCreate={(payload) => createMutation.mutateAsync(payload)}
                onUpdate={(id, payload) => updateMutation.mutateAsync({ id, payload })}
            />

            {/* Modal Gerar Mês */}
            <GenerateRecurringModal
                open={generateOpen}
                defaultMonth={monthParam}
                activeRules={activeRules}
                isGenerating={generateMutation.isPending}
                onOpenChange={setGenerateOpen}
                onGenerate={(payload) => generateMutation.mutateAsync(payload)}
            />

            {/* Modal Confirmar Exclusão */}
            <Dialog
                open={Boolean(deletingRule)}
                onOpenChange={(open) => {
                    if (!open) setDeletingRule(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Excluir regra de recorrência?</DialogTitle>
                        <DialogDescription>
                            A regra <strong>{deletingRule?.description}</strong> será removida
                            permanentemente. Os lançamentos já gerados em meses anteriores não
                            serão apagados.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deleteMutation.isPending}
                            onClick={() => setDeletingRule(null)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleteMutation.isPending}
                            onClick={handleConfirmDelete}
                        >
                            {deleteMutation.isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Excluir regra
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}