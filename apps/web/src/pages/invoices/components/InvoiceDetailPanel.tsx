import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
    Calendar,
    CheckCircle2,
    CreditCard,
    Layers,
    Lock,
    LockOpen,
    RotateCcw,
    Users,
} from 'lucide-react';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    useReverseInvoicePayment,
    useUpdateInvoiceStatus,
} from '@/hooks/useInvoices';
import { formatCurrency, formatDateBR } from '@/lib/format';
import {
    ACCOUNT_TYPE_LABELS,
    TRANSACTION_STATUS_LABELS,
} from '@/pages/transactions/constants';
import type { InvoiceDetail, InvoicePaymentItem } from '@/types/invoice';
import {
    formatInvoiceRef,
    INVOICE_STATUS_BADGE_CLASSES,
    INVOICE_STATUS_LABELS,
    REIMBURSEMENT_STATUS_LABELS,
} from '../constants';

interface InvoiceDetailPanelProps {
    invoice?: InvoiceDetail;
    isLoading: boolean;
    onOpenPayModal: () => void;
}

export function InvoiceDetailPanel({
    invoice,
    isLoading,
    onOpenPayModal,
}: InvoiceDetailPanelProps) {
    const updateStatusMutation = useUpdateInvoiceStatus();
    const reversePaymentMutation = useReverseInvoicePayment();
    const [paymentToReverse, setPaymentToReverse] = useState<InvoicePaymentItem | null>(null);

    if (isLoading) {
        return (
            <Card>
                <CardHeader className="space-y-2">
                    <Skeleton className="h-6 w-56" />
                    <Skeleton className="h-4 w-72" />
                </CardHeader>
                <CardContent className="space-y-4">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-48 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (!invoice) return null;

    const { summary, account, expenses, payments } = invoice;
    const paidPercent =
        summary.grossTotalCents > 0
            ? Math.min(100, (summary.paidAmountCents / summary.grossTotalCents) * 100)
            : 0;

    const limitUsagePercent =
        account.creditLimitCents && account.creditLimitCents > 0
            ? Math.min(100, (summary.grossTotalCents / account.creditLimitCents) * 100)
            : null;

    const canPay =
        invoice.status !== 'PAID' &&
        summary.grossTotalCents > 0 &&
        summary.remainingAmountCents > 0;

    function handleToggleStatus() {
        if (!invoice || invoice.status === 'PAID') return;
        const nextStatus = invoice.status === 'OPEN' ? 'CLOSED' : 'OPEN';
        updateStatusMutation.mutate({
            id: invoice.id,
            payload: { status: nextStatus },
        });
    }

    async function handleConfirmReverse() {
        if (!invoice || !paymentToReverse) return;

        try {
            await reversePaymentMutation.mutateAsync({
                invoiceId: invoice.id,
                paymentId: paymentToReverse.id,
            });
            setPaymentToReverse(null);
        } catch {
            // Toast de erro já exibido pelo hook useReverseInvoicePayment
        }
    }

    return (
        <div className="space-y-4">
            {/* Cabeçalho e resumo financeiro da fatura selecionada */}
            <Card>
                <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <CreditCard className="h-5 w-5 text-primary" />
                            <CardTitle className="text-lg">
                                {account.name} —{' '}
                                {formatInvoiceRef(
                                    invoice.referenceYear,
                                    invoice.referenceMonth,
                                )}
                            </CardTitle>
                            <Badge
                                variant="outline"
                                className={INVOICE_STATUS_BADGE_CLASSES[invoice.status]}
                            >
                                {INVOICE_STATUS_LABELS[invoice.status]}
                            </Badge>
                        </div>

                        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                            <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                Fechamento: {formatDateBR(invoice.closingDate)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                Vencimento: <strong>{formatDateBR(invoice.dueDate)}</strong>
                            </span>
                            {account.creditLimitCents !== null && (
                                <span>
                                    Limite: {formatCurrency(account.creditLimitCents)}
                                    {limitUsagePercent !== null &&
                                        ` (${limitUsagePercent.toFixed(0)}% nesta fatura)`}
                                </span>
                            )}
                        </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {invoice.status !== 'PAID' && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={updateStatusMutation.isPending}
                                onClick={handleToggleStatus}
                            >
                                {invoice.status === 'OPEN' ? (
                                    <>
                                        <Lock className="mr-1.5 h-3.5 w-3.5" />
                                        Fechar fatura
                                    </>
                                ) : (
                                    <>
                                        <LockOpen className="mr-1.5 h-3.5 w-3.5" />
                                        Reabrir fatura
                                    </>
                                )}
                            </Button>
                        )}

                        {canPay && (
                            <Button type="button" size="sm" onClick={onOpenPayModal}>
                                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                                Pagar fatura
                            </Button>
                        )}
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    {/* Bloco Bruto -> Abatimentos -> Líquido -> Pago/Restante */}
                    <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Total Bruto (Boleto)
                            </p>
                            <p className="mt-0.5 text-lg font-bold tabular-nums">
                                {formatCurrency(summary.grossTotalCents)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {summary.expensesCount}{' '}
                                {summary.expensesCount === 1 ? 'compra ativa' : 'compras ativas'}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-muted-foreground">
                                Abatimentos de Terceiros
                            </p>
                            <p className="mt-0.5 text-lg font-bold text-sky-600 tabular-nums">
                                {summary.reimbursableTotalCents > 0
                                    ? `- ${formatCurrency(summary.reimbursableTotalCents)}`
                                    : formatCurrency(0)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Somente rateios reembolsáveis
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-muted-foreground">Seu Custo Líquido</p>
                            <p className="mt-0.5 text-lg font-bold text-rose-600 tabular-nums">
                                {formatCurrency(summary.netTotalCents)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Impacto real no orçamento
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-muted-foreground">Quitação</p>
                            <p className="mt-0.5 text-lg font-bold text-emerald-600 tabular-nums">
                                {formatCurrency(summary.paidAmountCents)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Restante:{' '}
                                <span className="font-medium text-foreground">
                                    {formatCurrency(summary.remainingAmountCents)}
                                </span>
                            </p>
                        </div>
                    </div>

                    {/* Barra de progresso de pagamento */}
                    {summary.grossTotalCents > 0 && (
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Progresso de pagamento da fatura</span>
                                <span className="font-medium tabular-nums">
                                    {paidPercent.toFixed(0)}% quitado
                                </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                    className="h-full rounded-full bg-emerald-500 transition-all"
                                    style={{ width: `${paidPercent}%` }}
                                />
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Tabela de compras da fatura */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">Lançamentos da Fatura</CardTitle>
                    <CardDescription>
                        Compras e parcelas alocadas neste ciclo, com detalhamento de rateios
                        e custo líquido individual.
                    </CardDescription>
                </CardHeader>

                <CardContent className="p-0">
                    {expenses.length === 0 ? (
                        <div className="px-6 py-10 text-center text-sm text-muted-foreground">
                            Nenhuma compra lançada nesta fatura até o momento.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Data</TableHead>
                                        <TableHead>Descrição</TableHead>
                                        <TableHead>Categoria</TableHead>
                                        <TableHead>Rateios</TableHead>
                                        <TableHead className="text-right">Bruto</TableHead>
                                        <TableHead className="text-right">Seu Custo</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {expenses.map((expense) => {
                                        const isCancelled = expense.status === 'CANCELLED';
                                        const hasReimbursable = expense.reimbursableAmountCents > 0;

                                        return (
                                            <TableRow
                                                key={expense.id}
                                                className={isCancelled ? 'opacity-50 line-through' : ''}
                                            >
                                                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                                                    {formatDateBR(expense.transactionDate)}
                                                </TableCell>

                                                <TableCell className="min-w-[200px]">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-medium">
                                                            {expense.description}
                                                        </span>
                                                        {expense.installmentNumber &&
                                                            expense.totalInstallments && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="gap-1 font-mono text-[11px]"
                                                                >
                                                                    <Layers className="h-3 w-3" />
                                                                    {expense.installmentNumber}/
                                                                    {expense.totalInstallments}
                                                                </Badge>
                                                            )}
                                                    </div>
                                                    {(expense.merchant || expense.notes) && (
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {expense.merchant?.name}
                                                            {expense.merchant && expense.notes ? ' • ' : ''}
                                                            {expense.notes}
                                                        </p>
                                                    )}
                                                </TableCell>

                                                <TableCell className="whitespace-nowrap text-xs">
                                                    {expense.category ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span
                                                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                                style={{
                                                                    backgroundColor: expense.category.color,
                                                                }}
                                                            />
                                                            <span>
                                                                {expense.category.name}
                                                                {expense.subcategory
                                                                    ? ` › ${expense.subcategory.name}`
                                                                    : ''}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">—</span>
                                                    )}
                                                </TableCell>

                                                <TableCell className="min-w-[160px]">
                                                    {expense.splits.length === 0 ? (
                                                        <span className="text-xs text-muted-foreground">
                                                            —
                                                        </span>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1">
                                                            {expense.splits.map((split) => (
                                                                <Badge
                                                                    key={split.id}
                                                                    variant="secondary"
                                                                    className={
                                                                        split.isReimbursable
                                                                            ? 'gap-1 bg-sky-500/10 text-[11px] text-sky-700'
                                                                            : 'gap-1 text-[11px] text-muted-foreground'
                                                                    }
                                                                    title={
                                                                        split.isReimbursable
                                                                            ? `Reembolsável (${REIMBURSEMENT_STATUS_LABELS[split.reimbursementStatus]})`
                                                                            : 'Não reembolsável (não abate da fatura)'
                                                                    }
                                                                >
                                                                    <Users className="h-3 w-3" />
                                                                    {split.personName}:{' '}
                                                                    {formatCurrency(split.amountCents)}
                                                                    {!split.isReimbursable && ' (sem abate)'}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    )}
                                                </TableCell>

                                                <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">
                                                    {formatCurrency(expense.amountCents)}
                                                </TableCell>

                                                <TableCell className="whitespace-nowrap text-right tabular-nums">
                                                    <span
                                                        className={
                                                            hasReimbursable
                                                                ? 'font-semibold text-sky-700'
                                                                : 'text-muted-foreground'
                                                        }
                                                    >
                                                        {formatCurrency(expense.netAmountCents)}
                                                    </span>
                                                </TableCell>

                                                <TableCell>
                                                    <Badge
                                                        variant={
                                                            expense.status === 'PAID'
                                                                ? 'default'
                                                                : 'secondary'
                                                        }
                                                        className={
                                                            expense.status === 'PAID'
                                                                ? 'bg-emerald-600 text-white'
                                                                : ''
                                                        }
                                                    >
                                                        {TRANSACTION_STATUS_LABELS[expense.status]}
                                                    </Badge>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Histórico de pagamentos e estorno */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                        Histórico de Pagamentos ({payments.length})
                    </CardTitle>
                    <CardDescription>
                        Pagamentos integrais ou parciais registrados para esta fatura. Você
                        pode estornar qualquer lançamento com reversão automática de status.
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    {payments.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-foreground">
                            Nenhum pagamento registrado para esta fatura ainda.
                        </p>
                    ) : (
                        <div className="divide-y rounded-lg border">
                            {payments.map((payment) => (
                                <div
                                    key={payment.id}
                                    className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-medium">
                                                {payment.account.name}
                                            </span>
                                            <Badge variant="outline" className="text-[11px]">
                                                {ACCOUNT_TYPE_LABELS[payment.account.type]}
                                            </Badge>
                                            <span className="text-xs text-muted-foreground">
                                                em {formatDateBR(payment.transactionDate)}
                                            </span>
                                        </div>
                                        {payment.notes && (
                                            <p className="text-xs text-muted-foreground">
                                                {payment.notes}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                                        <span className="font-semibold text-emerald-600 tabular-nums">
                                            {formatCurrency(payment.amountCents)}
                                        </span>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                            disabled={reversePaymentMutation.isPending}
                                            onClick={() => setPaymentToReverse(payment)}
                                        >
                                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                            Estornar
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
            <ConfirmDialog
                open={Boolean(paymentToReverse)}
                onOpenChange={(open) => {
                    if (!open) setPaymentToReverse(null);
                }}
                variant="destructive"
                title="Estornar pagamento da fatura"
                description={
                    paymentToReverse && (
                        <span className="space-y-2 block">
                            <span>
                                Deseja estornar o pagamento de{' '}
                                <strong className="text-foreground">
                                    {formatCurrency(paymentToReverse.amountCents)}
                                </strong>{' '}
                                feito via{' '}
                                <strong className="text-foreground">
                                    {paymentToReverse.account.name}
                                </strong>
                                ?
                            </span>
                            <span className="block text-xs">
                                Se o total pago ficar menor que o valor bruto, a fatura será
                                reaberta e as compras voltarão para Pendente.
                            </span>
                        </span>
                    )
                }
                confirmLabel="Sim, estornar"
                isLoading={reversePaymentMutation.isPending}
                onConfirm={handleConfirmReverse}
            />
        </div>
    );
}