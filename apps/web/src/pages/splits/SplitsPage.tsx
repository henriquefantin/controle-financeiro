import { useMemo, useState } from 'react';
import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Layers,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { usePeriod } from '@/contexts/PeriodContext';
import {
    useDeleteSplit,
    useSplits,
    useUpdateSplitStatus,
} from '@/hooks/useSplits';
import type { ReimbursementStatus, SplitItem } from '@/types/split';
import { InstallmentGroupSplitModal } from './components/InstallmentGroupSplitModal';
import { ReceiveSplitModal } from './components/ReceiveSplitModal';
import { SplitFormModal } from './components/SplitFormModal';
import { SplitsByPersonGrid } from './components/SplitsByPersonGrid';
import { SplitsSummaryCards } from './components/SplitsSummaryCards';
import {
    formatCentsBRL,
    formatDateBR,
    REIMBURSEMENT_STATUS_BADGE_CLASSES,
    REIMBURSEMENT_STATUS_LABELS,
} from './splitUtils';

const REIMBURSABLE_FILTER_LABELS: Record<'ALL' | 'true' | 'false', string> = {
    ALL: 'Todos os tipos',
    true: 'Apenas reembolsáveis',
    false: 'Apenas não reembolsáveis',
};

const STATUS_FILTER_LABELS: Record<'ALL' | ReimbursementStatus, string> = {
    ALL: 'Todos os status',
    PENDING: 'Pendente',
    RECEIVED: 'Recebido',
};

export function SplitsPage() {
    const { year, month } = usePeriod();
    const currentMonthParam = `${year}-${String(month).padStart(2, '0')}`;

    const [periodScope, setPeriodScope] = useState<'month' | 'all'>('month');
    const [personSearch, setPersonSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | ReimbursementStatus>(
        'ALL',
    );
    const [reimbursableFilter, setReimbursableFilter] = useState<
        'ALL' | 'true' | 'false'
    >('ALL');
    const [page, setPage] = useState(1);

    const [formOpen, setFormOpen] = useState(false);
    const [editingSplit, setEditingSplit] = useState<SplitItem | null>(null);
    const [batchModalOpen, setBatchModalOpen] = useState(false);
    const [splitToReceive, setSplitToReceive] = useState<SplitItem | null>(null);
    const [splitToRevert, setSplitToRevert] = useState<SplitItem | null>(null);
    const [splitToDelete, setSplitToDelete] = useState<SplitItem | null>(null);

    const splitsQuery = useSplits({
        month: periodScope === 'month' ? currentMonthParam : undefined,
        personName: personSearch.trim() || undefined,
        reimbursementStatus: statusFilter === 'ALL' ? undefined : statusFilter,
        isReimbursable:
            reimbursableFilter === 'ALL'
                ? undefined
                : reimbursableFilter === 'true',
        page,
        limit: 20,
    });

    const revertStatusMutation = useUpdateSplitStatus();
    const deleteMutation = useDeleteSplit();

    const splits = splitsQuery.data?.splits ?? [];
    const pagination = splitsQuery.data?.pagination;
    const byPerson = splitsQuery.data?.byPerson ?? [];

    const suggestedPeople = useMemo(
        () => byPerson.map((p) => p.personName),
        [byPerson],
    );

    const hasActiveFilters =
        personSearch.trim() !== '' ||
        statusFilter !== 'ALL' ||
        reimbursableFilter !== 'ALL';

    function resetFilters() {
        setPersonSearch('');
        setStatusFilter('ALL');
        setReimbursableFilter('ALL');
        setPage(1);
    }

    function handleOpenCreate() {
        setEditingSplit(null);
        setFormOpen(true);
    }

    function handleOpenEdit(split: SplitItem) {
        setEditingSplit(split);
        setFormOpen(true);
    }

    async function handleConfirmRevert() {
        if (!splitToRevert) return;
        try {
            await revertStatusMutation.mutateAsync({
                id: splitToRevert.id,
                payload: { reimbursementStatus: 'PENDING' },
            });
            setSplitToRevert(null);
        } catch {
            // Toast já exibido pelo hook
        }
    }

    async function handleConfirmDelete() {
        if (!splitToDelete) return;
        try {
            await deleteMutation.mutateAsync(splitToDelete.id);
            setSplitToDelete(null);
        } catch {
            // Toast já exibido pelo hook
        }
    }

    return (
        <div className="space-y-6">
            {/* Cabeçalho */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Rateios e Reembolsos
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Controle compras feitas para terceiros, contas divididas e o
                        recebimento de reembolsos.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setBatchModalOpen(true)}
                    >
                        <Layers className="mr-1.5 h-4 w-4" />
                        Ratear parcelamento
                    </Button>
                    <Button type="button" onClick={handleOpenCreate}>
                        <Plus className="mr-1.5 h-4 w-4" />
                        Novo rateio
                    </Button>
                </div>
            </div>

            {/* Alternador de escopo de período */}
            <div className="flex items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant={periodScope === 'month' ? 'default' : 'outline'}
                    onClick={() => {
                        setPeriodScope('month');
                        setPage(1);
                    }}
                >
                    Competência ({currentMonthParam})
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={periodScope === 'all' ? 'default' : 'outline'}
                    onClick={() => {
                        setPeriodScope('all');
                        setPage(1);
                    }}
                >
                    Todos os períodos
                </Button>
            </div>

            {/* Cards de resumo */}
            <SplitsSummaryCards
                summary={splitsQuery.data?.summary}
                isLoading={splitsQuery.isLoading}
            />

            {/* Consolidado "Quem me deve" */}
            <SplitsByPersonGrid
                people={byPerson}
                selectedPerson={personSearch}
                onSelectPerson={(name) => {
                    setPersonSearch(name);
                    setPage(1);
                }}
                isLoading={splitsQuery.isLoading}
            />

            {/* Filtros + Listagem */}
            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-base">Detalhamento de Rateios</CardTitle>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={resetFilters}
                            >
                                Limpar filtros
                            </Button>
                        )}
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Filtrar por pessoa..."
                                className="pl-9"
                                value={personSearch}
                                onChange={(e) => {
                                    setPersonSearch(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <Select
                            value={statusFilter}
                            onValueChange={(value) => {
                                setStatusFilter((value ?? 'ALL') as 'ALL' | ReimbursementStatus);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>{STATUS_FILTER_LABELS[statusFilter]}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todos os status</SelectItem>
                                <SelectItem value="PENDING">Pendente</SelectItem>
                                <SelectItem value="RECEIVED">Recebido</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={reimbursableFilter}
                            onValueChange={(value) => {
                                setReimbursableFilter(
                                    (value ?? 'ALL') as 'ALL' | 'true' | 'false',
                                );
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>
                                    {REIMBURSABLE_FILTER_LABELS[reimbursableFilter]}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todos os tipos</SelectItem>
                                <SelectItem value="true">Apenas reembolsáveis</SelectItem>
                                <SelectItem value="false">Apenas não reembolsáveis</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardHeader>

                <CardContent>
                    {splitsQuery.isLoading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 4 }).map((_, idx) => (
                                <Skeleton key={idx} className="h-12 w-full" />
                            ))}
                        </div>
                    ) : splits.length === 0 ? (
                        <div className="rounded-lg border border-dashed py-12 text-center">
                            <p className="text-sm font-medium">
                                Nenhum rateio encontrado para este filtro.
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Cadastre um rateio avulso ou aplique em lote sobre uma compra
                                parcelada.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pessoa</TableHead>
                                            <TableHead>Lançamento</TableHead>
                                            <TableHead>Vencimento</TableHead>
                                            <TableHead className="text-right">Rateio</TableHead>
                                            <TableHead>Tipo</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Ações</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {splits.map((split) => {
                                            const tx = split.transaction;
                                            const isInstallment =
                                                tx.installmentNumber && tx.totalInstallments;

                                            return (
                                                <TableRow key={split.id}>
                                                    <TableCell className="font-medium">
                                                        {split.personName}
                                                    </TableCell>

                                                    <TableCell>
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-medium">
                                                                {tx.description}
                                                            </span>
                                                            {isInstallment && (
                                                                <Badge variant="secondary" className="text-xs">
                                                                    {tx.installmentNumber}/{tx.totalInstallments}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">
                                                            {tx.account?.name ?? 'Conta'} • Total:{' '}
                                                            {formatCentsBRL(tx.amountCents)}
                                                        </p>
                                                    </TableCell>

                                                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                                                        {formatDateBR(tx.dueDate)}
                                                    </TableCell>

                                                    <TableCell className="whitespace-nowrap text-right font-semibold">
                                                        {formatCentsBRL(split.amountCents)}
                                                    </TableCell>

                                                    <TableCell>
                                                        {split.isReimbursable ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-sky-200 bg-sky-500/10 text-sky-700"
                                                            >
                                                                Reembolsável
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline">Não reembolsável</Badge>
                                                        )}
                                                    </TableCell>

                                                    <TableCell>
                                                        {split.isReimbursable ? (
                                                            <div>
                                                                <Badge
                                                                    variant="outline"
                                                                    className={
                                                                        REIMBURSEMENT_STATUS_BADGE_CLASSES[
                                                                        split.reimbursementStatus
                                                                        ]
                                                                    }
                                                                >
                                                                    {
                                                                        REIMBURSEMENT_STATUS_LABELS[
                                                                        split.reimbursementStatus
                                                                        ]
                                                                    }
                                                                </Badge>
                                                                {split.receivedAt && (
                                                                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                                        em {formatDateBR(split.receivedAt)}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                —
                                                            </span>
                                                        )}
                                                    </TableCell>

                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {split.isReimbursable &&
                                                                split.reimbursementStatus === 'PENDING' && (
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                                                        onClick={() => setSplitToReceive(split)}
                                                                    >
                                                                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                                        Receber
                                                                    </Button>
                                                                )}

                                                            {split.isReimbursable &&
                                                                split.reimbursementStatus === 'RECEIVED' && (
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                                                                        onClick={() => setSplitToRevert(split)}
                                                                    >
                                                                        <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                                        Estornar
                                                                    </Button>
                                                                )}

                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                title="Editar rateio"
                                                                onClick={() => handleOpenEdit(split)}
                                                            >
                                                                <Pencil className="h-4 w-4" />
                                                            </Button>

                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                title="Excluir rateio"
                                                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                                                onClick={() => setSplitToDelete(split)}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            {pagination && pagination.totalPages > 1 && (
                                <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm">
                                    <span className="text-muted-foreground">
                                        Página {pagination.page} de {pagination.totalPages} (
                                        {pagination.total} registros)
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={pagination.page <= 1}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        >
                                            <ChevronLeft className="mr-1 h-4 w-4" />
                                            Anterior
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={pagination.page >= pagination.totalPages}
                                            onClick={() => setPage((p) => p + 1)}
                                        >
                                            Próxima
                                            <ChevronRight className="ml-1 h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Modais */}
            <SplitFormModal
                open={formOpen}
                onOpenChange={setFormOpen}
                editingSplit={editingSplit}
                currentMonthParam={currentMonthParam}
                suggestedPeople={suggestedPeople}
            />

            <InstallmentGroupSplitModal
                open={batchModalOpen}
                onOpenChange={setBatchModalOpen}
                suggestedPeople={suggestedPeople}
            />

            <ReceiveSplitModal
                split={splitToReceive}
                onClose={() => setSplitToReceive(null)}
            />

            <ConfirmDialog
                open={Boolean(splitToRevert)}
                onOpenChange={(open) => {
                    if (!open) setSplitToRevert(null);
                }}
                title="Estornar recebimento"
                description={
                    splitToRevert && (
                        <span>
                            Deseja voltar o reembolso de{' '}
                            <strong className="text-foreground">
                                {formatCentsBRL(splitToRevert.amountCents)}
                            </strong>{' '}
                            de{' '}
                            <strong className="text-foreground">
                                {splitToRevert.personName}
                            </strong>{' '}
                            para <strong>Pendente</strong>? A data de recebimento será limpa.
                        </span>
                    )
                }
                confirmLabel="Voltar para pendente"
                isLoading={revertStatusMutation.isPending}
                onConfirm={handleConfirmRevert}
            />

            <ConfirmDialog
                open={Boolean(splitToDelete)}
                onOpenChange={(open) => {
                    if (!open) setSplitToDelete(null);
                }}
                variant="destructive"
                title="Excluir rateio"
                description={
                    splitToDelete && (
                        <span>
                            Deseja remover o rateio de{' '}
                            <strong className="text-foreground">
                                {formatCentsBRL(splitToDelete.amountCents)}
                            </strong>{' '}
                            atribuído a{' '}
                            <strong className="text-foreground">
                                {splitToDelete.personName}
                            </strong>
                            ? O valor voltará a compor 100% do seu custo líquido na fatura e
                            nos orçamentos.
                        </span>
                    )
                }
                confirmLabel="Excluir rateio"
                isLoading={deleteMutation.isPending}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
}