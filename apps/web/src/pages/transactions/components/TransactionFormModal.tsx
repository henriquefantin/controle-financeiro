import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Info, Loader2, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import {
    useCreateTransaction,
    useUpdateTransaction,
} from '@/hooks/useTransactions';
import {
    centsToInputString,
    formatCurrency,
    getTodayDateInput,
    parseCurrencyToCents,
} from '@/lib/format';
import type { Account } from '@/types/account';
import type { Category } from '@/types/category';
import type { Merchant } from '@/types/merchant';
import type {
    CostNature,
    EditableTransactionType,
    Transaction,
} from '@/types/transaction';
import { ACCOUNT_TYPE_LABELS, COST_NATURE_LABELS } from '../constants';

interface TransactionFormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingTransaction: Transaction | null;
    accounts: Account[];
    categories: Category[];
    merchants: Merchant[];
}

export function TransactionFormModal({
    open,
    onOpenChange,
    editingTransaction,
    accounts,
    categories,
    merchants,
}: TransactionFormModalProps) {
    const isEditing = Boolean(editingTransaction);
    const isEditingInstallment = Boolean(editingTransaction?.installmentGroupId);

    const createMutation = useCreateTransaction();
    const updateMutation = useUpdateTransaction();
    const isSubmitting = createMutation.isPending || updateMutation.isPending;

    const [type, setType] = useState<EditableTransactionType>('EXPENSE');
    const [description, setDescription] = useState('');
    const [amountInput, setAmountInput] = useState('');
    const [accountId, setAccountId] = useState('');
    const [merchantId, setMerchantId] = useState('NONE');
    const [categoryId, setCategoryId] = useState('');
    const [subcategoryId, setSubcategoryId] = useState('NONE');
    const [costNature, setCostNature] = useState<CostNature>('VARIABLE');
    const [totalInstallments, setTotalInstallments] = useState('1');
    const [transactionDate, setTransactionDate] = useState(getTodayDateInput());
    const [dueDate, setDueDate] = useState('');
    const [status, setStatus] = useState<'PENDING' | 'PAID'>('PENDING');
    const [notes, setNotes] = useState('');
    const [autoSuggestedLabel, setAutoSuggestedLabel] = useState<string | null>(
        null,
    );
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;

        setFormError(null);
        setAutoSuggestedLabel(null);

        if (editingTransaction) {
            const txType: EditableTransactionType =
                editingTransaction.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
            setType(txType);
            setDescription(editingTransaction.description);
            setAmountInput(centsToInputString(editingTransaction.amountCents));
            setAccountId(editingTransaction.accountId);
            setMerchantId(editingTransaction.merchantId ?? 'NONE');
            setCategoryId(editingTransaction.categoryId ?? '');
            setSubcategoryId(editingTransaction.subcategoryId ?? 'NONE');
            setCostNature(editingTransaction.costNature ?? 'VARIABLE');
            setTotalInstallments(
                String(editingTransaction.totalInstallments ?? 1),
            );
            setTransactionDate(editingTransaction.transactionDate.slice(0, 10));
            setDueDate(editingTransaction.dueDate.slice(0, 10));
            setStatus(editingTransaction.status === 'PAID' ? 'PAID' : 'PENDING');
            setNotes(editingTransaction.notes ?? '');
            return;
        }

        setType('EXPENSE');
        setDescription('');
        setAmountInput('');
        setAccountId(accounts[0]?.id ?? '');
        setMerchantId('NONE');
        setCategoryId('');
        setSubcategoryId('NONE');
        setCostNature('VARIABLE');
        setTotalInstallments('1');
        setTransactionDate(getTodayDateInput());
        setDueDate('');
        setStatus('PENDING');
        setNotes('');
    }, [open, editingTransaction, accounts]);

    const availableAccounts = useMemo(() => {
        if (type === 'INCOME') {
            return accounts.filter((acc) => acc.type !== 'CREDIT_CARD');
        }
        return accounts;
    }, [accounts, type]);

    const availableCategories = useMemo(
        () => categories.filter((cat) => cat.type === type),
        [categories, type],
    );

    const selectedAccount = useMemo(
        () => accounts.find((acc) => acc.id === accountId) ?? null,
        [accounts, accountId],
    );

    const selectedMerchant = useMemo(
        () => merchants.find((m) => m.id === merchantId) ?? null,
        [merchants, merchantId],
    );

    const selectedCategory = useMemo(
        () => availableCategories.find((cat) => cat.id === categoryId) ?? null,
        [availableCategories, categoryId],
    );

    const availableSubcategories = selectedCategory?.subcategories ?? [];
    const selectedSubcategory =
        availableSubcategories.find((sub) => sub.id === subcategoryId) ?? null;

    const merchantLabel =
        merchantId === 'NONE' || !selectedMerchant
            ? 'Sem estabelecimento'
            : selectedMerchant.name;

    const accountLabel = selectedAccount
        ? `${selectedAccount.name} (${ACCOUNT_TYPE_LABELS[selectedAccount.type]})`
        : undefined;

    const subcategoryLabel =
        subcategoryId === 'NONE' || !selectedSubcategory
            ? 'Sem subcategoria'
            : selectedSubcategory.name;

    const statusLabel = status === 'PAID' ? 'Pago' : 'Pendente';

    const isCreditCard = selectedAccount?.type === 'CREDIT_CARD';
    const installmentsNumber = Math.max(
        1,
        Math.min(60, Number.parseInt(totalInstallments || '1', 10) || 1),
    );
    const amountCents = parseCurrencyToCents(amountInput);

    const installmentPreview = useMemo(() => {
        if (type !== 'EXPENSE' || installmentsNumber <= 1 || amountCents <= 0) {
            return null;
        }
        const base = Math.floor(amountCents / installmentsNumber);
        const remainder = amountCents % installmentsNumber;
        return {
            firstCents: base + remainder,
            regularCents: base,
            hasRemainder: remainder > 0,
        };
    }, [type, installmentsNumber, amountCents]);

    function handleTypeChange(nextType: EditableTransactionType) {
        if (isEditing) return;

        setType(nextType);
        setAutoSuggestedLabel(null);
        setCategoryId('');
        setSubcategoryId('NONE');

        if (nextType === 'INCOME') {
            setTotalInstallments('1');
            if (selectedAccount?.type === 'CREDIT_CARD') {
                const firstNonCard = accounts.find((acc) => acc.type !== 'CREDIT_CARD');
                setAccountId(firstNonCard?.id ?? '');
            }
        }
    }

    function handleMerchantChange(nextMerchantId: string | null) {
        const resolvedId = nextMerchantId ?? 'NONE';
        setMerchantId(resolvedId);
        setAutoSuggestedLabel(null);

        if (resolvedId === 'NONE') return;

        const merchant = merchants.find((m) => m.id === resolvedId);
        const defaultSub = merchant?.defaultSubcategory;
        if (!merchant || !defaultSub) return;

        if (defaultSub.isArchived || defaultSub.category.isArchived) return;

        if (defaultSub.category.type === type) {
            setCategoryId(defaultSub.category.id);
            setSubcategoryId(defaultSub.id);
            setAutoSuggestedLabel(
                `${defaultSub.category.name} › ${defaultSub.name}`,
            );
        }
    }

    function handleCategoryChange(nextCategoryId: string | null) {
        if (!nextCategoryId) return;
        setCategoryId(nextCategoryId);
        setSubcategoryId('NONE');
        setAutoSuggestedLabel(null);
    }

    function handleAccountChange(nextAccountId: string | null) {
        if (!nextAccountId) return;
        setAccountId(nextAccountId);
        const acc = accounts.find((item) => item.id === nextAccountId);
        if (acc?.type === 'CREDIT_CARD') {
            setStatus('PENDING');
            setDueDate('');
        }
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setFormError(null);

        const trimmedDesc = description.trim();
        if (trimmedDesc.length < 2) {
            setFormError('Informe uma descrição com pelo menos 2 caracteres.');
            return;
        }

        if (!accountId) {
            setFormError('Selecione uma conta ou cartão.');
            return;
        }

        if (!categoryId) {
            setFormError('Selecione uma categoria.');
            return;
        }

        if (amountCents < 1) {
            setFormError('Informe um valor maior que R$ 0,00.');
            return;
        }

        if (!transactionDate) {
            setFormError('Informe a data do lançamento.');
            return;
        }

        const normalizedSubcategoryId =
            subcategoryId === 'NONE' ? null : subcategoryId;
        const normalizedMerchantId = merchantId === 'NONE' ? null : merchantId;
        const trimmedNotes = notes.trim();
        const normalizedNotes = trimmedNotes.length > 0 ? trimmedNotes : null;

        if (isEditing && editingTransaction) {
            const payload = isEditingInstallment
                ? {
                    description: trimmedDesc,
                    categoryId,
                    subcategoryId: normalizedSubcategoryId,
                    merchantId: normalizedMerchantId,
                    ...(type === 'EXPENSE' && { costNature }),
                    notes: normalizedNotes,
                }
                : {
                    accountId,
                    categoryId,
                    subcategoryId: normalizedSubcategoryId,
                    merchantId: normalizedMerchantId,
                    description: trimmedDesc,
                    ...(type === 'EXPENSE' && { costNature }),
                    amountCents,
                    transactionDate,
                    ...(!isCreditCard && dueDate ? { dueDate } : {}),
                    notes: normalizedNotes,
                };

            await updateMutation.mutateAsync({
                id: editingTransaction.id,
                payload,
            });
            onOpenChange(false);
            return;
        }

        const effectiveInstallments = type === 'EXPENSE' ? installmentsNumber : 1;
        const effectiveStatus: 'PENDING' | 'PAID' =
            isCreditCard || effectiveInstallments > 1 ? 'PENDING' : status;

        await createMutation.mutateAsync({
            accountId,
            categoryId,
            subcategoryId: normalizedSubcategoryId,
            merchantId: normalizedMerchantId,
            description: trimmedDesc,
            type,
            ...(type === 'EXPENSE' && { costNature }),
            amountCents,
            totalInstallments: effectiveInstallments,
            transactionDate,
            ...(!isCreditCard && dueDate ? { dueDate } : {}),
            status: effectiveStatus,
            notes: normalizedNotes,
        });

        onOpenChange(false);
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? 'Editar lançamento' : 'Novo lançamento'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditing
                            ? 'Atualize os dados do lançamento selecionado.'
                            : 'Registre uma receita, despesa à vista ou compra parcelada (X/Y).'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Tipo: Despesa / Receita */}
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            type="button"
                            variant={type === 'EXPENSE' ? 'default' : 'outline'}
                            disabled={isEditing}
                            onClick={() => handleTypeChange('EXPENSE')}
                            className={
                                type === 'EXPENSE'
                                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                                    : ''
                            }
                        >
                            Despesa
                        </Button>
                        <Button
                            type="button"
                            variant={type === 'INCOME' ? 'default' : 'outline'}
                            disabled={isEditing}
                            onClick={() => handleTypeChange('INCOME')}
                            className={
                                type === 'INCOME'
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : ''
                            }
                        >
                            Receita
                        </Button>
                    </div>

                    {isEditingInstallment && (
                        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                            <Info className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>
                                Este item faz parte de um parcelamento. Aqui você pode ajustar
                                descrição, taxonomia e notas desta parcela; para alterar valor
                                de parcelas futuras, use <strong>Ver parcelamento</strong>.
                            </span>
                        </div>
                    )}

                    {/* Estabelecimento (com auto-sugestão) */}
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                            <Label htmlFor="tx-merchant">Estabelecimento (opcional)</Label>
                            {autoSuggestedLabel && (
                                <Badge
                                    variant="secondary"
                                    className="gap-1 bg-indigo-50 text-xs font-normal text-indigo-700"
                                >
                                    <Sparkles className="h-3 w-3" />
                                    Auto-sugerido: {autoSuggestedLabel}
                                </Badge>
                            )}
                        </div>
                        <Select value={merchantId} onValueChange={handleMerchantChange}>
                            <SelectTrigger id="tx-merchant" className="w-full min-w-0">
                                <SelectValue className="truncate">{merchantLabel}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="NONE">Sem estabelecimento</SelectItem>
                                {merchants.map((merchant) => (
                                    <SelectItem key={merchant.id} value={merchant.id}>
                                        <span className="flex items-center gap-2">
                                            <span>{merchant.name}</span>
                                            {merchant.defaultSubcategory && (
                                                <span className="text-xs text-muted-foreground">
                                                    ({merchant.defaultSubcategory.category.name} ›{' '}
                                                    {merchant.defaultSubcategory.name})
                                                </span>
                                            )}
                                        </span>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Descrição e Valor */}
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="tx-description">Descrição</Label>
                            <Input
                                id="tx-description"
                                placeholder={
                                    type === 'EXPENSE'
                                        ? 'Ex.: Compras no mercado, TV Samsung...'
                                        : 'Ex.: Salário mensal, Freelance...'
                                }
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                maxLength={120}
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tx-amount">
                                {!isEditing && installmentsNumber > 1
                                    ? 'Valor total (R$)'
                                    : 'Valor (R$)'}
                            </Label>
                            <Input
                                id="tx-amount"
                                inputMode="decimal"
                                placeholder="0,00"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                disabled={isEditingInstallment}
                                required
                            />
                        </div>
                    </div>

                    {/* Conta/Cartão e Natureza */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 min-w-0">
                            <Label htmlFor="tx-account">Conta / Cartão</Label>
                            <Select
                                value={accountId}
                                onValueChange={handleAccountChange}
                                disabled={isEditingInstallment}
                            >
                                <SelectTrigger id="tx-account" className="w-full min-w-0">
                                    <SelectValue
                                        placeholder="Selecione a conta..."
                                        className="truncate"
                                    >
                                        {accountLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {availableAccounts.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id}>
                                            {acc.name} ({ACCOUNT_TYPE_LABELS[acc.type]})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {type === 'EXPENSE' && (
                            <div className="space-y-1.5 min-w-0">
                                <Label htmlFor="tx-nature">Natureza do custo</Label>
                                <Select
                                    value={costNature}
                                    onValueChange={(value) => {
                                        if (value) setCostNature(value as CostNature);
                                    }}
                                >
                                    <SelectTrigger id="tx-nature" className="w-full min-w-0">
                                        <SelectValue className="truncate">
                                            {COST_NATURE_LABELS[costNature]}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Object.entries(COST_NATURE_LABELS).map(([key, label]) => (
                                            <SelectItem key={key} value={key}>
                                                {label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    {/* Categoria e Subcategoria */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 min-w-0">
                            <Label htmlFor="tx-category">Categoria</Label>
                            <Select value={categoryId} onValueChange={handleCategoryChange}>
                                <SelectTrigger id="tx-category" className="w-full min-w-0">
                                    <SelectValue
                                        placeholder="Selecione a categoria..."
                                        className="truncate"
                                    >
                                        {selectedCategory ? (
                                            <span className="flex items-center gap-2 truncate">
                                                <span
                                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                    style={{ backgroundColor: selectedCategory.color }}
                                                />
                                                <span className="truncate">
                                                    {selectedCategory.name}
                                                </span>
                                            </span>
                                        ) : undefined}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {availableCategories.map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            <span className="flex items-center gap-2">
                                                <span
                                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                    style={{ backgroundColor: cat.color }}
                                                />
                                                {cat.name}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5 min-w-0">
                            <Label htmlFor="tx-subcategory">Subcategoria (opcional)</Label>
                            <Select
                                value={subcategoryId}
                                onValueChange={(value) => setSubcategoryId(value ?? 'NONE')}
                                disabled={!categoryId || availableSubcategories.length === 0}
                            >
                                <SelectTrigger id="tx-subcategory" className="w-full min-w-0">
                                    <SelectValue className="truncate">
                                        {subcategoryLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="NONE">Sem subcategoria</SelectItem>
                                    {availableSubcategories.map((sub) => (
                                        <SelectItem key={sub.id} value={sub.id}>
                                            {sub.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Datas, Parcelas e Status */}
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="tx-date">
                                {type === 'EXPENSE' ? 'Data da compra' : 'Data'}
                            </Label>
                            <Input
                                id="tx-date"
                                type="date"
                                value={transactionDate}
                                onChange={(e) => setTransactionDate(e.target.value)}
                                disabled={isEditingInstallment}
                                required
                            />
                        </div>

                        {!isCreditCard && (
                            <div className="space-y-1.5">
                                <Label htmlFor="tx-due-date">Vencimento (opcional)</Label>
                                <Input
                                    id="tx-due-date"
                                    type="date"
                                    value={dueDate}
                                    onChange={(e) => setDueDate(e.target.value)}
                                    disabled={isEditingInstallment}
                                />
                            </div>
                        )}

                        {!isEditing && type === 'EXPENSE' && (
                            <div className="space-y-1.5">
                                <Label htmlFor="tx-installments">Parcelas (1 a 60)</Label>
                                <Input
                                    id="tx-installments"
                                    type="number"
                                    min={1}
                                    max={60}
                                    value={totalInstallments}
                                    onChange={(e) => setTotalInstallments(e.target.value)}
                                />
                            </div>
                        )}

                        {!isEditing && !isCreditCard && installmentsNumber === 1 && (
                            <div className="space-y-1.5 min-w-0">
                                <Label htmlFor="tx-status">Status inicial</Label>
                                <Select
                                    value={status}
                                    onValueChange={(value) => {
                                        if (value) setStatus(value as 'PENDING' | 'PAID');
                                    }}
                                >
                                    <SelectTrigger id="tx-status" className="w-full min-w-0">
                                        <SelectValue className="truncate">
                                            {statusLabel}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="PENDING">Pendente</SelectItem>
                                        <SelectItem value="PAID">Pago</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    {/* Aviso de alocação automática de fatura */}
                    {isCreditCard && (
                        <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3 text-xs text-muted-foreground">
                            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>
                                Compras no <strong>{selectedAccount.name}</strong> são alocadas
                                automaticamente na fatura conforme o dia de fechamento (dia{' '}
                                {selectedAccount.closingDay ?? '—'}) e ficam como{' '}
                                <strong>Pendente</strong> até o pagamento da fatura.
                            </span>
                        </div>
                    )}

                    {/* Prévia de parcelamento X/Y */}
                    {!isEditing && installmentPreview && (
                        <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950">
                            <p className="font-semibold">
                                Resumo do parcelamento ({installmentsNumber}x):
                            </p>
                            <p className="mt-1">
                                {installmentPreview.hasRemainder ? (
                                    <>
                                        1ª parcela de{' '}
                                        <strong>
                                            {formatCurrency(installmentPreview.firstCents)}
                                        </strong>{' '}
                                        + {installmentsNumber - 1} parcelas de{' '}
                                        <strong>
                                            {formatCurrency(installmentPreview.regularCents)}
                                        </strong>{' '}
                                        (total exato: {formatCurrency(amountCents)}).
                                    </>
                                ) : (
                                    <>
                                        {installmentsNumber} parcelas iguais de{' '}
                                        <strong>
                                            {formatCurrency(installmentPreview.regularCents)}
                                        </strong>{' '}
                                        (total: {formatCurrency(amountCents)}).
                                    </>
                                )}
                            </p>
                        </div>
                    )}

                    {/* Observações */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tx-notes">Observações (opcional)</Label>
                        <Textarea
                            id="tx-notes"
                            rows={2}
                            maxLength={500}
                            placeholder="Detalhes extras, número do pedido, lembrete..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </div>

                    {formError && (
                        <p className="text-sm font-medium text-destructive">{formError}</p>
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
                            {isSubmitting && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {isEditing
                                ? 'Salvar alterações'
                                : installmentsNumber > 1
                                    ? `Criar ${installmentsNumber} parcelas`
                                    : 'Salvar lançamento'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}