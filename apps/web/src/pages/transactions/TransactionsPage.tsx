import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { usePeriod } from '@/contexts/PeriodContext';
import { useAccounts } from '@/hooks/useAccounts';
import { useCategories } from '@/hooks/useCategories';
import { useMerchants } from '@/hooks/useMerchants';
import {
    useDeleteTransaction,
    useTransactions,
    useUpdateTransactionStatus,
} from '@/hooks/useTransactions';
import type {
    ListTransactionsParams,
    Transaction,
    TransactionStatus,
} from '@/types/transaction';
import { InstallmentGroupModal } from './components/InstallmentGroupModal';
import {
    INITIAL_FILTER_STATE,
    TransactionFiltersBar,
    type TransactionsFilterState,
} from './components/TransactionFiltersBar';
import { TransactionFormModal } from './components/TransactionFormModal';
import { TransactionSummaryBar } from './components/TransactionSummaryBar';
import { TransactionTable } from './components/TransactionTable';

export function TransactionsPage() {
    const { year, month } = usePeriod();
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;

    const [filters, setFilters] = useState<TransactionsFilterState>(INITIAL_FILTER_STATE);
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [page, setPage] = useState(1);

    const [formModalOpen, setFormModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [selectedInstallmentGroupId, setSelectedInstallmentGroupId] = useState<string | null>(null);

    const [transactionToDelete, setTransactionToDelete] = useState<Transaction | null>(null);

    // Debounce da busca textual para evitar excesso de chamadas à API
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(filters.search.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [filters.search]);

    // Volta para página 1 sempre que mudar mês ou filtros
    useEffect(() => {
        setPage(1);
    }, [
        monthKey,
        filters.ignoreMonth,
        filters.type,
        filters.status,
        filters.costNature,
        filters.accountId,
        filters.categoryId,
        filters.subcategoryId,
        filters.merchantId,
        debouncedSearch,
    ]);

    const queryParams = useMemo<ListTransactionsParams>(
        () => ({
            ...(filters.ignoreMonth ? {} : { month: monthKey }),
            ...(filters.type !== 'ALL' && { type: filters.type }),
            ...(filters.status !== 'ALL' && { status: filters.status }),
            ...(filters.costNature !== 'ALL' && { costNature: filters.costNature }),
            ...(filters.accountId !== 'ALL' && { accountId: filters.accountId }),
            ...(filters.categoryId !== 'ALL' && { categoryId: filters.categoryId }),
            ...(filters.subcategoryId !== 'ALL' && {
                subcategoryId: filters.subcategoryId,
            }),
            ...(filters.merchantId !== 'ALL' && { merchantId: filters.merchantId }),
            ...(debouncedSearch && { search: debouncedSearch }),
            page,
            pageSize: 20,
        }),
        [filters, monthKey, debouncedSearch, page],
    );

    const { data, isLoading, isFetching } = useTransactions(queryParams);
    const { data: accounts = [] } = useAccounts({ includeArchived: false });
    const { data: categories = [] } = useCategories({ includeArchived: false });
    const { data: merchants = [] } = useMerchants({ includeArchived: false });

    const statusMutation = useUpdateTransactionStatus();
    const deleteMutation = useDeleteTransaction();

    function handleOpenCreate() {
        setEditingTransaction(null);
        setFormModalOpen(true);
    }

    function handleOpenEdit(transaction: Transaction) {
        setEditingTransaction(transaction);
        setFormModalOpen(true);
    }

    function handleToggleStatus(
        transaction: Transaction,
        nextStatus: TransactionStatus,
    ) {
        statusMutation.mutate({
            id: transaction.id,
            payload: { status: nextStatus },
        });
    }

    function handleDelete(transaction: Transaction) {
        setTransactionToDelete(transaction);
    }

    async function handleConfirmDelete() {
        if (!transactionToDelete) return;

        try {
            await deleteMutation.mutateAsync(transactionToDelete.id);
            setTransactionToDelete(null);
        } catch {
            // Toast de erro já exibido pelo hook useDeleteTransaction
        }
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Lançamentos</h1>
                    <p className="text-sm text-muted-foreground">
                        {filters.ignoreMonth
                            ? 'Exibindo lançamentos de todos os períodos'
                            : `Competência selecionada: ${String(month).padStart(2, '0')}/${year}`}
                    </p>
                </div>

                <Button onClick={handleOpenCreate}>
                    <Plus className="mr-2 h-4 w-4" />
                    Novo lançamento
                </Button>
            </div>

            <TransactionSummaryBar
                summary={data?.summary}
                totalCount={data?.pagination.total}
                isLoading={isLoading}
            />

            <TransactionFiltersBar
                filters={filters}
                onChange={setFilters}
                accounts={accounts}
                categories={categories}
                merchants={merchants}
            />

            <TransactionTable
                transactions={data?.transactions ?? []}
                pagination={data?.pagination}
                isLoading={isLoading || isFetching}
                onPageChange={setPage}
                onEdit={handleOpenEdit}
                onToggleStatus={handleToggleStatus}
                onDelete={handleDelete}
                onOpenInstallmentGroup={setSelectedInstallmentGroupId}
            />

            <TransactionFormModal
                open={formModalOpen}
                onOpenChange={setFormModalOpen}
                editingTransaction={editingTransaction}
                accounts={accounts}
                categories={categories}
                merchants={merchants}
            />

            <InstallmentGroupModal
                groupId={selectedInstallmentGroupId}
                onClose={() => setSelectedInstallmentGroupId(null)}
                categories={categories}
            />

            <ConfirmDialog
                open={Boolean(transactionToDelete)}
                onOpenChange={(open) => {
                    if (!open) setTransactionToDelete(null);
                }}
                variant="destructive"
                title="Excluir lançamento"
                description={
                    transactionToDelete && (
                        <span>
                            Deseja excluir permanentemente o lançamento{' '}
                            <strong className="text-foreground">
                                "{transactionToDelete.description}"
                            </strong>
                            ? Esta ação não pode ser desfeita.
                        </span>
                    )
                }
                confirmLabel="Excluir lançamento"
                isLoading={deleteMutation.isPending}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
}