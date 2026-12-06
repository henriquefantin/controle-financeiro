import { useEffect, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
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
    useCreateInstallmentGroupSplits,
    useEligibleExpenseTransactions,
} from '@/hooks/useSplits';
import type {
    InstallmentGroupOption,
    InstallmentSplitMode,
    InstallmentSplitScope,
} from '@/types/split';
import {
    formatCentsBRL,
    parseCurrencyInputToCents,
    SPLIT_MODE_LABELS,
    SPLIT_SCOPE_LABELS,
} from '../splitUtils';

interface InstallmentGroupSplitModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    suggestedPeople: string[];
}

export function InstallmentGroupSplitModal({
    open,
    onOpenChange,
    suggestedPeople,
}: InstallmentGroupSplitModalProps) {
    const [groupId, setGroupId] = useState('');
    const [personName, setPersonName] = useState('');
    const [mode, setMode] = useState<InstallmentSplitMode>('FULL');
    const [scope, setScope] = useState<InstallmentSplitScope>('pending');
    const [amountInput, setAmountInput] = useState('');
    const [percentageInput, setPercentageInput] = useState('50');
    const [isReimbursable, setIsReimbursable] = useState(true);
    const [formError, setFormError] = useState('');

    // Busca despesas sem filtro de mês para localizar parcelamentos ativos
    const expensesQuery = useEligibleExpenseTransactions(undefined, open);
    const batchMutation = useCreateInstallmentGroupSplits();

    const installmentGroups = useMemo<InstallmentGroupOption[]>(() => {
        const map = new Map<string, InstallmentGroupOption>();

        for (const tx of expensesQuery.data ?? []) {
            if (!tx.installmentGroupId || map.has(tx.installmentGroupId)) continue;
            map.set(tx.installmentGroupId, {
                groupId: tx.installmentGroupId,
                description: tx.description,
                totalInstallments: tx.totalInstallments ?? 1,
                accountName: tx.account?.name ?? 'Conta',
                sampleAmountCents: tx.amountCents,
            });
        }

        return Array.from(map.values());
    }, [expensesQuery.data]);

    const selectedGroup = useMemo(
        () => installmentGroups.find((g) => g.groupId === groupId) ?? null,
        [installmentGroups, groupId],
    );

    useEffect(() => {
        if (!open) return;
        setGroupId('');
        setPersonName('');
        setMode('FULL');
        setScope('pending');
        setAmountInput('');
        setPercentageInput('50');
        setIsReimbursable(true);
        setFormError('');
    }, [open]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setFormError('');

        if (!groupId) {
            setFormError('Selecione um parcelamento.');
            return;
        }

        const trimmedPerson = personName.trim();
        if (trimmedPerson.length < 2) {
            setFormError('Informe o nome da pessoa (mínimo 2 caracteres).');
            return;
        }

        let amountCents: number | undefined;
        let percentage: number | undefined;

        if (mode === 'FIXED_AMOUNT') {
            amountCents = parseCurrencyInputToCents(amountInput);
            if (amountCents <= 0) {
                setFormError('Informe um valor fixo por parcela maior que zero.');
                return;
            }
        }

        if (mode === 'PERCENTAGE') {
            const parsedPercent = Number(percentageInput.replace(',', '.'));
            if (
                !Number.isFinite(parsedPercent) ||
                parsedPercent <= 0 ||
                parsedPercent > 100
            ) {
                setFormError('Informe um percentual entre 1 e 100.');
                return;
            }
            percentage = parsedPercent;
        }

        try {
            await batchMutation.mutateAsync({
                groupId,
                payload: {
                    personName: trimmedPerson,
                    mode,
                    scope,
                    isReimbursable,
                    ...(mode === 'FIXED_AMOUNT' && amountCents ? { amountCents } : {}),
                    ...(mode === 'PERCENTAGE' && percentage ? { percentage } : {}),
                },
            });
            onOpenChange(false);
        } catch {
            // Toast de erro já exibido pelo hook
        }
    }

    const selectedGroupLabel = selectedGroup
        ? `${selectedGroup.description} (${selectedGroup.totalInstallments}x • ${selectedGroup.accountName})`
        : expensesQuery.isLoading
            ? 'Carregando parcelamentos...'
            : 'Selecione um parcelamento';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Layers className="h-5 w-5 text-primary" />
                        Rateio em lote no parcelamento
                    </DialogTitle>
                    <DialogDescription>
                        Aplica o rateio automaticamente em todas as parcelas escolhidas em
                        uma única operação atômica. Se alguma parcela estourar o limite,
                        nada é gravado.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label>Compra parcelada</Label>
                        <Select
                            value={groupId}
                            onValueChange={(value) => setGroupId(value ?? '')}
                            disabled={expensesQuery.isLoading}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>{selectedGroupLabel}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {installmentGroups.length === 0 ? (
                                    <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                                        Nenhum parcelamento ativo encontrado.
                                    </div>
                                ) : (
                                    installmentGroups.map((group) => (
                                        <SelectItem key={group.groupId} value={group.groupId}>
                                            {group.description} ({group.totalInstallments}x •{' '}
                                            {formatCentsBRL(group.sampleAmountCents)}/parcela)
                                        </SelectItem>
                                    ))
                                )}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="batch-person-name">Pessoa</Label>
                        <Input
                            id="batch-person-name"
                            placeholder="Ex.: Kauterine"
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

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Modo de cálculo</Label>
                            <Select
                                value={mode}
                                onValueChange={(value) => {
                                    if (value) setMode(value as InstallmentSplitMode);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{SPLIT_MODE_LABELS[mode]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="FULL">
                                        100% de cada parcela (Integral)
                                    </SelectItem>
                                    <SelectItem value="FIXED_AMOUNT">
                                        Valor fixo por parcela (R$)
                                    </SelectItem>
                                    <SelectItem value="PERCENTAGE">
                                        Percentual sobre cada parcela (%)
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Escopo das parcelas</Label>
                            <Select
                                value={scope}
                                onValueChange={(value) => {
                                    if (value) setScope(value as InstallmentSplitScope);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{SPLIT_SCOPE_LABELS[scope]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">
                                        Apenas parcelas pendentes
                                    </SelectItem>
                                    <SelectItem value="all">Todas as parcelas ativas</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {mode === 'FIXED_AMOUNT' && (
                        <div className="space-y-2">
                            <Label htmlFor="batch-fixed-amount">
                                Valor por parcela (R$)
                            </Label>
                            <Input
                                id="batch-fixed-amount"
                                placeholder="0,00"
                                inputMode="decimal"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {mode === 'PERCENTAGE' && (
                        <div className="space-y-2">
                            <Label htmlFor="batch-percentage">
                                Percentual de cada parcela (%)
                            </Label>
                            <Input
                                id="batch-percentage"
                                type="number"
                                min={1}
                                max={100}
                                step="0.01"
                                value={percentageInput}
                                onChange={(e) => setPercentageInput(e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {mode === 'FULL' && (
                        <p className="rounded-md border border-sky-200 bg-sky-500/5 px-3 py-2 text-xs text-sky-800">
                            No modo <strong>100% Integral</strong>, cada parcela recebe o
                            rateio do seu valor exato — absorvendo automaticamente o centavo
                            restante da 1ª parcela.
                        </p>
                    )}

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border p-3 text-sm">
                        <input
                            type="checkbox"
                            checked={isReimbursable}
                            onChange={(e) => setIsReimbursable(e.target.checked)}
                            className="h-4 w-4 rounded border-input"
                        />
                        <span>Marcar parcelas como reembolsáveis (abater das faturas)</span>
                    </label>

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
                            disabled={batchMutation.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={batchMutation.isPending}>
                            {batchMutation.isPending
                                ? 'Aplicando...'
                                : 'Aplicar nas parcelas'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}