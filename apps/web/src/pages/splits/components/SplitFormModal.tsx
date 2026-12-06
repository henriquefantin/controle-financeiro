import { useEffect, useMemo, useState } from 'react';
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
import {
    useCreateSplit,
    useEligibleExpenseTransactions,
    useUpdateSplit,
} from '@/hooks/useSplits';
import type { ReimbursementStatus, SplitItem } from '@/types/split';
import {
    centsToInputString,
    formatCentsBRL,
    formatDateBR,
    getTodayDateOnly,
    parseCurrencyInputToCents,
    REIMBURSEMENT_STATUS_LABELS,
} from '../splitUtils';

interface SplitFormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingSplit: SplitItem | null;
    currentMonthParam: string;
    suggestedPeople: string[];
}

export function SplitFormModal({
    open,
    onOpenChange,
    editingSplit,
    currentMonthParam,
    suggestedPeople,
}: SplitFormModalProps) {
    const isEditing = Boolean(editingSplit);

    const [onlyCurrentMonth, setOnlyCurrentMonth] = useState(true);
    const [transactionId, setTransactionId] = useState('');
    const [personName, setPersonName] = useState('');
    const [amountInput, setAmountInput] = useState('');
    const [isReimbursable, setIsReimbursable] = useState(true);
    const [reimbursementStatus, setReimbursementStatus] =
        useState<ReimbursementStatus>('PENDING');
    const [receivedAt, setReceivedAt] = useState(getTodayDateOnly());
    const [formError, setFormError] = useState('');

    const eligibleExpensesQuery = useEligibleExpenseTransactions(
        onlyCurrentMonth ? currentMonthParam : undefined,
        open && !isEditing,
    );

    const createMutation = useCreateSplit();
    const updateMutation = useUpdateSplit();
    const isSubmitting = createMutation.isPending || updateMutation.isPending;

    const eligibleTransactions = eligibleExpensesQuery.data ?? [];

    const selectedTransaction = useMemo(
        () => eligibleTransactions.find((tx) => tx.id === transactionId) ?? null,
        [eligibleTransactions, transactionId],
    );

    useEffect(() => {
        if (!open) return;

        setFormError('');

        if (editingSplit) {
            setTransactionId(editingSplit.transactionId);
            setPersonName(editingSplit.personName);
            setAmountInput(centsToInputString(editingSplit.amountCents));
            setIsReimbursable(editingSplit.isReimbursable);
            setReimbursementStatus(editingSplit.reimbursementStatus);
            setReceivedAt(
                editingSplit.receivedAt
                    ? editingSplit.receivedAt.slice(0, 10)
                    : getTodayDateOnly(),
            );
        } else {
            setOnlyCurrentMonth(true);
            setTransactionId('');
            setPersonName('');
            setAmountInput('');
            setIsReimbursable(true);
            setReimbursementStatus('PENDING');
            setReceivedAt(getTodayDateOnly());
        }
    }, [open, editingSplit]);

    function applyQuickPercentage(percent: number) {
        const baseAmount = isEditing
            ? (editingSplit?.transaction.amountCents ?? 0)
            : (selectedTransaction?.amountCents ?? 0);

        if (baseAmount <= 0) return;

        const computed = Math.round((baseAmount * percent) / 100);
        setAmountInput(centsToInputString(computed));
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setFormError('');

        const trimmedPerson = personName.trim();
        const amountCents = parseCurrencyInputToCents(amountInput);

        if (!isEditing && !transactionId) {
            setFormError('Selecione uma despesa para vincular o rateio.');
            return;
        }

        if (trimmedPerson.length < 2) {
            setFormError('Informe o nome da pessoa (mínimo 2 caracteres).');
            return;
        }

        if (amountCents <= 0) {
            setFormError('Informe um valor de rateio maior que zero.');
            return;
        }

        const maxAmountCents = isEditing
            ? (editingSplit?.transaction.amountCents ?? Infinity)
            : (selectedTransaction?.amountCents ?? Infinity);

        if (amountCents > maxAmountCents) {
            setFormError(
                `O valor não pode ultrapassar o total da despesa (${formatCentsBRL(maxAmountCents)}).`,
            );
            return;
        }

        try {
            if (isEditing && editingSplit) {
                await updateMutation.mutateAsync({
                    id: editingSplit.id,
                    payload: {
                        personName: trimmedPerson,
                        amountCents,
                        isReimbursable,
                    },
                });
            } else {
                const effectiveStatus: ReimbursementStatus = isReimbursable
                    ? reimbursementStatus
                    : 'PENDING';

                await createMutation.mutateAsync({
                    transactionId,
                    personName: trimmedPerson,
                    amountCents,
                    isReimbursable,
                    reimbursementStatus: effectiveStatus,
                    ...(effectiveStatus === 'RECEIVED' && receivedAt
                        ? { receivedAt }
                        : {}),
                });
            }

            onOpenChange(false);
        } catch {
            // Toast de erro já exibido pelo hook
        }
    }

    const selectedTransactionLabel = selectedTransaction
        ? `${selectedTransaction.description}${selectedTransaction.installmentNumber &&
            selectedTransaction.totalInstallments
            ? ` (${selectedTransaction.installmentNumber}/${selectedTransaction.totalInstallments})`
            : ''
        } — ${formatCentsBRL(selectedTransaction.amountCents)}`
        : eligibleExpensesQuery.isLoading
            ? 'Carregando despesas...'
            : 'Selecione uma despesa';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? 'Editar rateio' : 'Novo rateio / reembolso'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditing
                            ? 'Ajuste o nome da pessoa, valor ou se o rateio abate o seu custo líquido.'
                            : 'Vincule a parte de um terceiro a uma despesa ativa. Rateios reembolsáveis abatem automaticamente a fatura e os orçamentos.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {isEditing && editingSplit ? (
                        <div className="rounded-md border bg-muted/40 p-3 text-sm">
                            <p className="font-medium">
                                {editingSplit.transaction.description}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Despesa total:{' '}
                                {formatCentsBRL(editingSplit.transaction.amountCents)} •
                                Vencimento: {formatDateBR(editingSplit.transaction.dueDate)}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Despesa vinculada</Label>
                                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                                    <input
                                        type="checkbox"
                                        checked={onlyCurrentMonth}
                                        onChange={(e) => {
                                            setOnlyCurrentMonth(e.target.checked);
                                            setTransactionId('');
                                        }}
                                        className="h-3.5 w-3.5 rounded border-input"
                                    />
                                    Apenas mês atual ({currentMonthParam})
                                </label>
                            </div>

                            <Select
                                value={transactionId}
                                onValueChange={(value) => setTransactionId(value ?? '')}
                                disabled={eligibleExpensesQuery.isLoading}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{selectedTransactionLabel}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {eligibleTransactions.length === 0 ? (
                                        <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                                            Nenhuma despesa ativa encontrada neste período.
                                        </div>
                                    ) : (
                                        eligibleTransactions.map((tx) => {
                                            const inst =
                                                tx.installmentNumber && tx.totalInstallments
                                                    ? ` (${tx.installmentNumber}/${tx.totalInstallments})`
                                                    : '';
                                            return (
                                                <SelectItem key={tx.id} value={tx.id}>
                                                    {tx.description}
                                                    {inst} — {formatCentsBRL(tx.amountCents)} (
                                                    {formatDateBR(tx.dueDate)})
                                                </SelectItem>
                                            );
                                        })
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="split-person-name">Pessoa</Label>
                        <Input
                            id="split-person-name"
                            placeholder="Ex.: Kauterine, Edson, Vivian..."
                            value={personName}
                            onChange={(e) => setPersonName(e.target.value)}
                            required
                        />
                        {suggestedPeople.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {suggestedPeople.slice(0, 6).map((name) => (
                                    <button
                                        key={name}
                                        type="button"
                                        onClick={() => setPersonName(name)}
                                        className="rounded-full border bg-muted/50 px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                    >
                                        {name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="split-amount">Valor do rateio (R$)</Label>
                            {(selectedTransaction || editingSplit) && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPercentage(50)}
                                        className="rounded border px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                        50%
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPercentage(100)}
                                        className="rounded border px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                        100%
                                    </button>
                                </div>
                            )}
                        </div>
                        <Input
                            id="split-amount"
                            placeholder="0,00"
                            inputMode="decimal"
                            value={amountInput}
                            onChange={(e) => setAmountInput(e.target.value)}
                            required
                        />
                    </div>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-md border p-3">
                        <input
                            type="checkbox"
                            checked={isReimbursable}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                setIsReimbursable(checked);
                                if (!checked) {
                                    setReimbursementStatus('PENDING');
                                }
                            }}
                            className="mt-0.5 h-4 w-4 rounded border-input"
                        />
                        <span className="text-sm">
                            <strong className="block font-medium">
                                É reembolsável (abate meu custo real)
                            </strong>
                            <span className="text-xs text-muted-foreground">
                                Desmarque caso queira apenas registrar uma divisão informativa
                                sem descontar da fatura ou dos orçamentos.
                            </span>
                        </span>
                    </label>

                    {!isEditing && isReimbursable && (
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Status inicial</Label>
                                <Select
                                    value={reimbursementStatus}
                                    onValueChange={(value) => {
                                        if (value) {
                                            setReimbursementStatus(value as ReimbursementStatus);
                                        }
                                    }}
                                >
                                    <SelectTrigger className="w-full min-w-0">
                                        <SelectValue>
                                            {REIMBURSEMENT_STATUS_LABELS[reimbursementStatus]}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="PENDING">Pendente</SelectItem>
                                        <SelectItem value="RECEIVED">Já recebido</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {reimbursementStatus === 'RECEIVED' && (
                                <div className="space-y-2">
                                    <Label htmlFor="split-received-at">Data do recebimento</Label>
                                    <Input
                                        id="split-received-at"
                                        type="date"
                                        value={receivedAt}
                                        onChange={(e) => setReceivedAt(e.target.value)}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {formError && (
                        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                            {formError}
                        </p>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isSubmitting}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting
                                ? 'Salvando...'
                                : isEditing
                                    ? 'Salvar alterações'
                                    : 'Criar rateio'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}