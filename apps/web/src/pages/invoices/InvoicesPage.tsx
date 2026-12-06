import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CreditCard, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { usePeriod } from '@/contexts/PeriodContext';
import { useAccounts } from '@/hooks/useAccounts';
import { useInvoiceDetail, useInvoices } from '@/hooks/useInvoices';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { InvoiceStatus } from '@/types/invoice';
import { InvoiceDetailPanel } from './components/InvoiceDetailPanel';
import { InvoiceTotalsBar } from './components/InvoiceTotalsBar';
import { PayInvoiceModal } from './components/PayInvoiceModal';
import {
    formatInvoiceRef,
    INVOICE_STATUS_BADGE_CLASSES,
    INVOICE_STATUS_LABELS,
} from './constants';

export function InvoicesPage() {
    const { year, month } = usePeriod();

    const [periodScope, setPeriodScope] = useState<'month' | 'year'>('month');
    const [accountFilter, setAccountFilter] = useState<string>('ALL');
    const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'ALL'>(
        'ALL',
    );
    const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
        null,
    );
    const [payModalOpen, setPayModalOpen] = useState(false);

    const { data: accountsData } = useAccounts({ includeArchived: false });
    const allActiveAccounts = useMemo(() => accountsData ?? [], [accountsData]);

    const creditCards = useMemo(
        () => allActiveAccounts.filter((acc) => acc.type === 'CREDIT_CARD'),
        [allActiveAccounts],
    );

    const paymentAccounts = useMemo(
        () => allActiveAccounts.filter((acc) => acc.type !== 'CREDIT_CARD'),
        [allActiveAccounts],
    );

    const listParams = useMemo(
        () => ({
            year,
            ...(periodScope === 'month' && { month }),
            ...(accountFilter !== 'ALL' && { accountId: accountFilter }),
            ...(statusFilter !== 'ALL' && { status: statusFilter }),
        }),
        [year, month, periodScope, accountFilter, statusFilter],
    );

    const {
        data: invoicesData,
        isLoading: isLoadingList,
        isError,
        refetch,
    } = useInvoices(listParams);

    const invoices = invoicesData?.invoices ?? [];

    // Auto-seleciona a primeira fatura da lista quando muda o filtro/período
    useEffect(() => {
        if (invoices.length === 0) {
            setSelectedInvoiceId(null);
            return;
        }

        const stillExists = invoices.some((inv) => inv.id === selectedInvoiceId);
        if (!stillExists) {
            setSelectedInvoiceId(invoices[0].id);
        }
    }, [invoices, selectedInvoiceId]);

    const { data: selectedInvoiceDetail, isLoading: isLoadingDetail } =
        useInvoiceDetail(selectedInvoiceId);

    const selectedCardLabel =
        accountFilter === 'ALL'
            ? 'Todos os cartões'
            : (creditCards.find((c) => c.id === accountFilter)?.name ??
                'Todos os cartões');

    const selectedStatusLabel =
        statusFilter === 'ALL'
            ? 'Todos os status'
            : INVOICE_STATUS_LABELS[statusFilter];

    return (
        <div className="space-y-5">
            {/* Cabeçalho e barra de filtros */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h2 className="text-xl font-bold tracking-tight">
                        Faturas de Cartão
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Compare o valor bruto do boleto com seu custo líquido real e
                        gerencie pagamentos ou estornos.
                    </p>
                </div>

                <div className="grid gap-2 sm:grid-cols-3 lg:flex lg:items-center">
                    {/* Alternância Mês selecionado vs Ano inteiro */}
                    <div className="flex rounded-lg border bg-card p-1">
                        <Button
                            type="button"
                            size="sm"
                            variant={periodScope === 'month' ? 'secondary' : 'ghost'}
                            className="h-7 flex-1 text-xs"
                            onClick={() => setPeriodScope('month')}
                        >
                            {formatInvoiceRef(year, month)}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={periodScope === 'year' ? 'secondary' : 'ghost'}
                            className="h-7 flex-1 text-xs"
                            onClick={() => setPeriodScope('year')}
                        >
                            Ano {year}
                        </Button>
                    </div>

                    {/* Filtro por Cartão */}
                    <div className="sm:w-48">
                        <Select
                            value={accountFilter}
                            onValueChange={(value) => setAccountFilter(value ?? 'ALL')}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>{selectedCardLabel}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todos os cartões</SelectItem>
                                {creditCards.map((card) => (
                                    <SelectItem key={card.id} value={card.id}>
                                        {card.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Filtro por Status */}
                    <div className="sm:w-40">
                        <Select
                            value={statusFilter}
                            onValueChange={(value) =>
                                setStatusFilter((value ?? 'ALL') as InvoiceStatus | 'ALL')
                            }
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>{selectedStatusLabel}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todos os status</SelectItem>
                                <SelectItem value="OPEN">Aberta</SelectItem>
                                <SelectItem value="CLOSED">Fechada</SelectItem>
                                <SelectItem value="PAID">Paga</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </div>

            {/* Cards de resumo consolidado */}
            <InvoiceTotalsBar
                totals={invoicesData?.totals}
                invoicesCount={invoices.length}
                isLoading={isLoadingList}
            />

            {/* Tratamento de erro */}
            {isError && (
                <Card className="border-rose-200 bg-rose-500/5">
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                        <p className="text-sm text-rose-700">
                            Não foi possível carregar as faturas no momento.
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void refetch()}
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Tentar novamente
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* Estado vazio */}
            {!isLoadingList && !isError && invoices.length === 0 && (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                        <CreditCard className="h-9 w-9 text-muted-foreground/40" />
                        <p className="text-sm font-medium">
                            Nenhuma fatura encontrada para este filtro
                        </p>
                        <p className="max-w-md text-xs text-muted-foreground">
                            As faturas são geradas automaticamente ao lançar compras no cartão
                            de crédito. Experimente alternar para{' '}
                            <strong>Ano {year}</strong> ou navegar para outro mês no topo.
                        </p>
                        {periodScope === 'month' && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="mt-2"
                                onClick={() => setPeriodScope('year')}
                            >
                                <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
                                Ver todas as faturas de {year}
                            </Button>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Grade de faturas (seleção rápida) */}
            {invoices.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {invoices.map((inv) => {
                        const isSelected = inv.id === selectedInvoiceId;

                        return (
                            <button
                                key={inv.id}
                                type="button"
                                onClick={() => setSelectedInvoiceId(inv.id)}
                                className={cn(
                                    'rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/50',
                                    isSelected
                                        ? 'border-primary ring-2 ring-primary/15'
                                        : 'border-border',
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold">
                                            {inv.account.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Ref. {formatInvoiceRef(inv.referenceYear, inv.referenceMonth)}{' '}
                                            • Venc. {formatDateBR(inv.dueDate)}
                                        </p>
                                    </div>

                                    <Badge
                                        variant="outline"
                                        className={INVOICE_STATUS_BADGE_CLASSES[inv.status]}
                                    >
                                        {INVOICE_STATUS_LABELS[inv.status]}
                                    </Badge>
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs">
                                    <div>
                                        <p className="text-muted-foreground">Bruto</p>
                                        <p className="font-semibold tabular-nums">
                                            {formatCurrency(inv.summary.grossTotalCents)}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-muted-foreground">Seu custo</p>
                                        <p className="font-semibold text-rose-600 tabular-nums">
                                            {formatCurrency(inv.summary.netTotalCents)}
                                        </p>
                                    </div>
                                </div>

                                {inv.summary.reimbursableTotalCents > 0 && (
                                    <p className="mt-2 text-[11px] text-sky-700 tabular-nums">
                                        Abatimentos: -{' '}
                                        {formatCurrency(inv.summary.reimbursableTotalCents)}
                                    </p>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Detalhamento consolidado da fatura ativa */}
            {selectedInvoiceId && (
                <InvoiceDetailPanel
                    invoice={selectedInvoiceDetail}
                    isLoading={isLoadingDetail}
                    onOpenPayModal={() => setPayModalOpen(true)}
                />
            )}

            {/* Modal de pagamento integral/parcial */}
            <PayInvoiceModal
                invoice={selectedInvoiceDetail ?? null}
                open={payModalOpen}
                onClose={() => setPayModalOpen(false)}
                paymentAccounts={paymentAccounts}
            />
        </div>
    );
}