import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { usePayInvoice } from '@/hooks/useInvoices';
import {
    centsToInputString,
    formatCurrency,
    getTodayDateInput,
    parseCurrencyToCents,
} from '@/lib/format';
import { ACCOUNT_TYPE_LABELS } from '@/pages/transactions/constants';
import type { Account } from '@/types/account';
import type { InvoiceDetail } from '@/types/invoice';
import { formatInvoiceRef } from '../constants';

interface PayInvoiceModalProps {
    invoice: InvoiceDetail | null;
    open: boolean;
    onClose: () => void;
    paymentAccounts: Account[];
}

export function PayInvoiceModal({
    invoice,
    open,
    onClose,
    paymentAccounts,
}: PayInvoiceModalProps) {
    const payInvoiceMutation = usePayInvoice();

    const [paymentMode, setPaymentMode] = useState<'full' | 'partial'>('full');
    const [paymentAccountId, setPaymentAccountId] = useState('');
    const [amountInput, setAmountInput] = useState('');
    const [paymentDate, setPaymentDate] = useState(getTodayDateInput());
    const [notes, setNotes] = useState('');
    const [validationError, setValidationError] = useState<string | null>(null);

    useEffect(() => {
        if (!open || !invoice) return;

        setPaymentMode('full');
        setPaymentAccountId(paymentAccounts[0]?.id ?? '');
        setAmountInput(centsToInputString(invoice.summary.remainingAmountCents));
        setPaymentDate(getTodayDateInput());
        setNotes('');
        setValidationError(null);
    }, [open, invoice, paymentAccounts]);

    if (!invoice) return null;

    const remainingCents = invoice.summary.remainingAmountCents;
    const selectedAccount = paymentAccounts.find(
        (acc) => acc.id === paymentAccountId,
    );
    const selectedAccountLabel = selectedAccount
        ? `${selectedAccount.name} (${ACCOUNT_TYPE_LABELS[selectedAccount.type]})`
        : 'Selecione a conta pagadora';

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        if (!invoice) return;

        setValidationError(null);

        if (!paymentAccountId) {
            setValidationError('Selecione uma conta pagadora.');
            return;
        }

        let amountCents: number | undefined;

        if (paymentMode === 'partial') {
            const parsed = parseCurrencyToCents(amountInput);
            if (parsed <= 0) {
                setValidationError('Informe um valor válido maior que zero.');
                return;
            }
            if (parsed > remainingCents) {
                setValidationError(
                    `O valor não pode ultrapassar o saldo restante (${formatCurrency(remainingCents)}).`,
                );
                return;
            }
            amountCents = parsed;
        }

        await payInvoiceMutation.mutateAsync({
            id: invoice.id,
            payload: {
                paymentAccountId,
                ...(amountCents !== undefined && { amountCents }),
                ...(paymentDate && { paymentDate }),
                ...(notes.trim() ? { notes: notes.trim() } : {}),
            },
        });

        onClose();
    }

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        Pagar Fatura — {invoice.account.name}
                    </DialogTitle>
                    <DialogDescription>
                        Referência{' '}
                        <strong>
                            {formatInvoiceRef(invoice.referenceYear, invoice.referenceMonth)}
                        </strong>
                        . O pagamento gera um lançamento do tipo Pagamento de Fatura sem
                        dupla contagem nos gráficos de despesa.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                    <div>
                        <p className="text-muted-foreground">Total bruto</p>
                        <p className="mt-0.5 font-semibold tabular-nums">
                            {formatCurrency(invoice.summary.grossTotalCents)}
                        </p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Já pago</p>
                        <p className="mt-0.5 font-semibold text-emerald-600 tabular-nums">
                            {formatCurrency(invoice.summary.paidAmountCents)}
                        </p>
                    </div>
                    <div>
                        <p className="text-muted-foreground">Restante</p>
                        <p className="mt-0.5 font-semibold text-rose-600 tabular-nums">
                            {formatCurrency(remainingCents)}
                        </p>
                    </div>
                </div>

                {paymentAccounts.length === 0 ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-500/10 p-3 text-sm text-amber-800">
                        Nenhuma conta corrente, dinheiro ou poupança ativa encontrada para
                        debitar o pagamento. Cadastre uma conta antes de pagar a fatura.
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Modo: Integral vs Parcial */}
                        <div className="space-y-1.5">
                            <Label>Tipo de pagamento</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    type="button"
                                    variant={paymentMode === 'full' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => {
                                        setPaymentMode('full');
                                        setAmountInput(centsToInputString(remainingCents));
                                        setValidationError(null);
                                    }}
                                >
                                    Integral ({formatCurrency(remainingCents)})
                                </Button>
                                <Button
                                    type="button"
                                    variant={paymentMode === 'partial' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => {
                                        setPaymentMode('partial');
                                        setValidationError(null);
                                    }}
                                >
                                    Pagamento Parcial
                                </Button>
                            </div>
                        </div>

                        {/* Conta pagadora */}
                        <div className="space-y-1.5">
                            <Label>Conta pagadora</Label>
                            <Select
                                value={paymentAccountId}
                                onValueChange={(value) => {
                                    if (value) setPaymentAccountId(value);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{selectedAccountLabel}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {paymentAccounts.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id}>
                                            {acc.name} ({ACCOUNT_TYPE_LABELS[acc.type]})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="pay-amount">Valor (R$)</Label>
                                <Input
                                    id="pay-amount"
                                    inputMode="decimal"
                                    value={amountInput}
                                    onChange={(e) => setAmountInput(e.target.value)}
                                    disabled={paymentMode === 'full'}
                                    placeholder="0,00"
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="pay-date">Data do pagamento</Label>
                                <Input
                                    id="pay-date"
                                    type="date"
                                    value={paymentDate}
                                    onChange={(e) => setPaymentDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pay-notes">Observações (opcional)</Label>
                            <Textarea
                                id="pay-notes"
                                rows={2}
                                maxLength={500}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Ex.: Pix via Conta Caixa, adiantamento parcial..."
                            />
                        </div>

                        {validationError && (
                            <p className="text-xs font-medium text-rose-600">
                                {validationError}
                            </p>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                                disabled={payInvoiceMutation.isPending}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={payInvoiceMutation.isPending}>
                                {payInvoiceMutation.isPending && (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                Confirmar pagamento
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}