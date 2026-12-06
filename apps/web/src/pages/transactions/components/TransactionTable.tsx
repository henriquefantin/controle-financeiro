import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    CreditCard,
    Layers,
    MoreHorizontal,
    Pencil,
    Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatCurrency, formatDateBR } from '@/lib/format';
import type {
    Transaction,
    TransactionsPagination,
    TransactionStatus,
} from '@/types/transaction';
import {
    COST_NATURE_LABELS,
    TRANSACTION_STATUS_LABELS,
    TRANSACTION_TYPE_LABELS,
} from '../constants';

interface TransactionTableProps {
    transactions: Transaction[];
    pagination?: TransactionsPagination;
    isLoading: boolean;
    onPageChange: (page: number) => void;
    onEdit: (transaction: Transaction) => void;
    onToggleStatus: (
        transaction: Transaction,
        nextStatus: TransactionStatus,
    ) => void;
    onDelete: (transaction: Transaction) => void;
    onOpenInstallmentGroup: (groupId: string) => void;
}

function getStatusBadgeClass(status: TransactionStatus) {
    switch (status) {
        case 'PAID':
            return 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100';
        case 'PENDING':
            return 'bg-amber-100 text-amber-800 hover:bg-amber-100';
        case 'OVERDUE':
            return 'bg-rose-100 text-rose-800 hover:bg-rose-100';
        case 'CANCELLED':
            return 'bg-slate-200 text-slate-600 line-through hover:bg-slate-200';
    }
}

export function TransactionTable({
    transactions,
    pagination,
    isLoading,
    onPageChange,
    onEdit,
    onToggleStatus,
    onDelete,
    onOpenInstallmentGroup,
}: TransactionTableProps) {
    if (isLoading && transactions.length === 0) {
        return (
            <Card className="p-8 text-center text-sm text-muted-foreground">
                Carregando lançamentos...
            </Card>
        );
    }

    if (!isLoading && transactions.length === 0) {
        return (
            <Card className="p-10 text-center">
                <p className="text-base font-medium">Nenhum lançamento encontrado</p>
                <p className="mt-1 text-sm text-muted-foreground">
                    Ajuste os filtros acima ou clique em <strong>Novo lançamento</strong>{' '}
                    para registrar uma receita ou despesa.
                </p>
            </Card>
        );
    }

    return (
        <Card className="overflow-hidden">
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Vencimento</TableHead>
                            <TableHead>Descrição / Estabelecimento</TableHead>
                            <TableHead>Categoria</TableHead>
                            <TableHead>Conta / Fatura</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Valor</TableHead>
                            <TableHead className="w-[56px]" />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {transactions.map((tx) => {
                            const isEditable =
                                tx.type === 'INCOME' || tx.type === 'EXPENSE';
                            const isIncome = tx.type === 'INCOME';
                            const isCancelled = tx.status === 'CANCELLED';

                            return (
                                <TableRow
                                    key={tx.id}
                                    className={isCancelled ? 'opacity-60' : undefined}
                                >
                                    <TableCell className="whitespace-nowrap">
                                        <div className="font-medium">
                                            {formatDateBR(tx.dueDate)}
                                        </div>
                                        {tx.transactionDate !== tx.dueDate && (
                                            <div className="text-xs text-muted-foreground">
                                                Compra: {formatDateBR(tx.transactionDate)}
                                            </div>
                                        )}
                                    </TableCell>

                                    <TableCell className="min-w-[210px]">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-medium">{tx.description}</span>

                                            {tx.installmentGroupId &&
                                                tx.installmentNumber &&
                                                tx.totalInstallments && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onOpenInstallmentGroup(tx.installmentGroupId!)
                                                        }
                                                        className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                                                        title="Ver e editar parcelamento"
                                                    >
                                                        <Layers className="h-3 w-3" />
                                                        {tx.installmentNumber}/{tx.totalInstallments}
                                                    </button>
                                                )}
                                        </div>

                                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                            {tx.merchant && <span>{tx.merchant.name}</span>}
                                            {tx.costNature && (
                                                <span>• {COST_NATURE_LABELS[tx.costNature]}</span>
                                            )}
                                            {!isEditable && (
                                                <span>• {TRANSACTION_TYPE_LABELS[tx.type]}</span>
                                            )}
                                        </div>
                                    </TableCell>

                                    <TableCell className="whitespace-nowrap">
                                        {tx.category ? (
                                            <div>
                                                <div className="flex items-center gap-1.5 text-sm font-medium">
                                                    <span
                                                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: tx.category.color }}
                                                    />
                                                    {tx.category.name}
                                                </div>
                                                {tx.subcategory && (
                                                    <div className="pl-4 text-xs text-muted-foreground">
                                                        {tx.subcategory.name}
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">—</span>
                                        )}
                                    </TableCell>

                                    <TableCell className="whitespace-nowrap">
                                        <div className="flex items-center gap-1.5 text-sm">
                                            {tx.account.type === 'CREDIT_CARD' && (
                                                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                                            )}
                                            <span>{tx.account.name}</span>
                                        </div>
                                        {tx.invoice && (
                                            <div className="text-xs text-muted-foreground">
                                                Fatura{' '}
                                                {String(tx.invoice.referenceMonth).padStart(2, '0')}/
                                                {tx.invoice.referenceYear}
                                            </div>
                                        )}
                                    </TableCell>

                                    <TableCell className="whitespace-nowrap">
                                        <Badge
                                            variant="secondary"
                                            className={getStatusBadgeClass(tx.status)}
                                        >
                                            {TRANSACTION_STATUS_LABELS[tx.status]}
                                        </Badge>
                                    </TableCell>

                                    <TableCell className="whitespace-nowrap text-right font-semibold">
                                        <span
                                            className={
                                                isIncome
                                                    ? 'text-emerald-600'
                                                    : tx.type === 'EXPENSE'
                                                        ? 'text-rose-600'
                                                        : 'text-foreground'
                                            }
                                        >
                                            {isIncome ? '+' : tx.type === 'EXPENSE' ? '-' : ''}{' '}
                                            {formatCurrency(tx.amountCents)}
                                        </span>
                                    </TableCell>

                                    <TableCell>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger
                                                render={
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8"
                                                        aria-label="Ações do lançamento"
                                                    />
                                                }
                                            >
                                                <MoreHorizontal className="h-4 w-4" />
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                {tx.status !== 'PAID' && !tx.invoice && (
                                                    <DropdownMenuItem
                                                        onClick={() => onToggleStatus(tx, 'PAID')}
                                                    >
                                                        <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                                                        Marcar como pago
                                                    </DropdownMenuItem>
                                                )}

                                                {tx.status === 'PAID' && !tx.invoice && (
                                                    <DropdownMenuItem
                                                        onClick={() => onToggleStatus(tx, 'PENDING')}
                                                    >
                                                        <Clock className="mr-2 h-4 w-4 text-amber-600" />
                                                        Reabrir como pendente
                                                    </DropdownMenuItem>
                                                )}

                                                {isEditable && !isCancelled && (
                                                    <DropdownMenuItem onClick={() => onEdit(tx)}>
                                                        <Pencil className="mr-2 h-4 w-4" />
                                                        Editar lançamento
                                                    </DropdownMenuItem>
                                                )}

                                                {tx.installmentGroupId && (
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            onOpenInstallmentGroup(tx.installmentGroupId!)
                                                        }
                                                    >
                                                        <Layers className="mr-2 h-4 w-4 text-indigo-600" />
                                                        Ver parcelamento (X/Y)
                                                    </DropdownMenuItem>
                                                )}

                                                {!tx.installmentGroupId && isEditable && (
                                                    <>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() => onDelete(tx)}
                                                            className="text-rose-600 focus:text-rose-600"
                                                        >
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            Excluir lançamento
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>

            {/* Paginação */}
            {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
                    <span className="text-muted-foreground">
                        Página {pagination.page} de {pagination.totalPages} (
                        {pagination.total} registros)
                    </span>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={pagination.page <= 1}
                            onClick={() => onPageChange(pagination.page - 1)}
                        >
                            <ChevronLeft className="mr-1 h-4 w-4" />
                            Anterior
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={pagination.page >= pagination.totalPages}
                            onClick={() => onPageChange(pagination.page + 1)}
                        >
                            Próxima
                            <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}
        </Card>
    );
}