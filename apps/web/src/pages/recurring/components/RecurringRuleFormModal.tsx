import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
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
import type { Account } from '@/types/account';
import type { Category } from '@/types/category';
import type { Merchant } from '@/types/merchant';
import type {
    CreateRecurringRulePayload,
    RecurringRule,
    RecurringRuleType,
    UpdateRecurringRulePayload,
} from '@/types/recurring';
import type { CostNature } from '@/types/transaction';
import {
    centsToInputString,
    COST_NATURE_LABELS,
    getTodayDateOnly,
    parseCurrencyInputToCents,
} from '../recurringUtils';

interface RecurringRuleFormModalProps {
    open: boolean;
    rule: RecurringRule | null;
    accounts: Account[];
    categories: Category[];
    merchants: Merchant[];
    isSubmitting: boolean;
    onOpenChange: (open: boolean) => void;
    onCreate: (payload: CreateRecurringRulePayload) => Promise<unknown>;
    onUpdate: (
        id: string,
        payload: UpdateRecurringRulePayload,
    ) => Promise<unknown>;
}

const NONE_VALUE = '__NONE__';
const COST_NATURES: CostNature[] = [
    'FIXED',
    'SUBSCRIPTION',
    'VARIABLE',
    'SEASONAL',
];

export function RecurringRuleFormModal({
    open,
    rule,
    accounts,
    categories,
    merchants,
    isSubmitting,
    onOpenChange,
    onCreate,
    onUpdate,
}: RecurringRuleFormModalProps) {
    const isEditing = Boolean(rule);

    const [type, setType] = useState<RecurringRuleType>('EXPENSE');
    const [description, setDescription] = useState('');
    const [accountId, setAccountId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [subcategoryId, setSubcategoryId] = useState('');
    const [merchantId, setMerchantId] = useState('');
    const [costNature, setCostNature] = useState<CostNature>('FIXED');
    const [amountInput, setAmountInput] = useState('');
    const [isVariableAmount, setIsVariableAmount] = useState(false);
    const [dayOfMonth, setDayOfMonth] = useState('5');
    const [startDate, setStartDate] = useState(getTodayDateOnly);
    const [endDate, setEndDate] = useState('');
    const [cancelReminderDate, setCancelReminderDate] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;

        setFormError(null);

        if (rule) {
            setType(rule.type);
            setDescription(rule.description);
            setAccountId(rule.accountId);
            setCategoryId(rule.categoryId);
            setSubcategoryId(rule.subcategoryId ?? '');
            setMerchantId(rule.merchantId ?? '');
            setCostNature(rule.costNature);
            setAmountInput(centsToInputString(rule.expectedAmountCents));
            setIsVariableAmount(rule.isVariableAmount);
            setDayOfMonth(String(rule.dayOfMonth));
            setStartDate(rule.startDate);
            setEndDate(rule.endDate ?? '');
            setCancelReminderDate(rule.cancelReminderDate ?? '');
        } else {
            setType('EXPENSE');
            setDescription('');
            setAccountId('');
            setCategoryId('');
            setSubcategoryId('');
            setMerchantId('');
            setCostNature('FIXED');
            setAmountInput('');
            setIsVariableAmount(false);
            setDayOfMonth('5');
            setStartDate(getTodayDateOnly());
            setEndDate('');
            setCancelReminderDate('');
        }
    }, [open, rule]);

    // Receitas recorrentes não podem ser vinculadas a cartão de crédito
    const eligibleAccounts = useMemo(() => {
        return accounts.filter((acc) => {
            if (type === 'INCOME' && acc.type === 'CREDIT_CARD') return false;
            return !acc.isArchived || acc.id === rule?.accountId;
        });
    }, [accounts, type, rule?.accountId]);

    const eligibleCategories = useMemo(() => {
        return categories.filter(
            (cat) => cat.type === type && (!cat.isArchived || cat.id === rule?.categoryId),
        );
    }, [categories, type, rule?.categoryId]);

    const selectedCategory = useMemo(
        () => eligibleCategories.find((cat) => cat.id === categoryId) ?? null,
        [eligibleCategories, categoryId],
    );

    const eligibleSubcategories = useMemo(() => {
        if (!selectedCategory) return [];
        return selectedCategory.subcategories.filter(
            (sub) => !sub.isArchived || sub.id === rule?.subcategoryId,
        );
    }, [selectedCategory, rule?.subcategoryId]);

    const eligibleMerchants = useMemo(() => {
        return merchants.filter(
            (m) => !m.isArchived || m.id === rule?.merchantId,
        );
    }, [merchants, rule?.merchantId]);

    function handleTypeChange(nextType: RecurringRuleType) {
        setType(nextType);
        setCategoryId('');
        setSubcategoryId('');

        if (nextType === 'INCOME') {
            const currentAccount = accounts.find((a) => a.id === accountId);
            if (currentAccount?.type === 'CREDIT_CARD') {
                setAccountId('');
            }
            setCostNature('FIXED');
            setCancelReminderDate('');
        }
    }

    function handleCategoryChange(nextCategoryId: string) {
        setCategoryId(nextCategoryId);
        setSubcategoryId('');
    }

    function handleMerchantChange(nextValue: string) {
        const resolvedId = nextValue === NONE_VALUE ? '' : nextValue;
        setMerchantId(resolvedId);

        if (!resolvedId) return;

        const merchant = eligibleMerchants.find((m) => m.id === resolvedId);
        const defaultSub = merchant?.defaultSubcategory;

        if (
            defaultSub &&
            !defaultSub.isArchived &&
            !defaultSub.category.isArchived &&
            defaultSub.category.type === type
        ) {
            setCategoryId(defaultSub.category.id);
            setSubcategoryId(defaultSub.id);
        }
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        setFormError(null);

        const trimmedDescription = description.trim();
        const expectedAmountCents = parseCurrencyInputToCents(amountInput);
        const parsedDay = Number(dayOfMonth);

        if (trimmedDescription.length < 2) {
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

        if (expectedAmountCents <= 0) {
            setFormError('Informe um valor previsto maior que R$ 0,00.');
            return;
        }

        if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
            setFormError('O dia do mês deve estar entre 1 e 31.');
            return;
        }

        if (!startDate) {
            setFormError('Informe a data de início da vigência.');
            return;
        }

        if (endDate && endDate < startDate) {
            setFormError('A data de término não pode ser anterior à data de início.');
            return;
        }

        try {
            if (isEditing && rule) {
                const payload: UpdateRecurringRulePayload = {
                    accountId,
                    categoryId,
                    subcategoryId: subcategoryId || null,
                    merchantId: merchantId || null,
                    description: trimmedDescription,
                    ...(type === 'EXPENSE' && { costNature }),
                    expectedAmountCents,
                    isVariableAmount,
                    dayOfMonth: parsedDay,
                    startDate,
                    endDate: endDate || null,
                    cancelReminderDate: cancelReminderDate || null,
                };

                await onUpdate(rule.id, payload);
            } else {
                const payload: CreateRecurringRulePayload = {
                    accountId,
                    categoryId,
                    ...(subcategoryId && { subcategoryId }),
                    ...(merchantId && { merchantId }),
                    description: trimmedDescription,
                    type,
                    ...(type === 'EXPENSE' && { costNature }),
                    expectedAmountCents,
                    isVariableAmount,
                    dayOfMonth: parsedDay,
                    startDate,
                    ...(endDate && { endDate }),
                    ...(cancelReminderDate && { cancelReminderDate }),
                    isActive: true,
                };

                await onCreate(payload);
            }

            onOpenChange(false);
        } catch {
            // Erros da API já são exibidos via toast no hook
        }
    }

    const selectedAccountLabel =
        eligibleAccounts.find((a) => a.id === accountId)?.name ??
        'Selecione a conta';
    const selectedCategoryLabel =
        selectedCategory?.name ?? 'Selecione a categoria';
    const selectedSubcategoryLabel = subcategoryId
        ? (eligibleSubcategories.find((s) => s.id === subcategoryId)?.name ??
            'Sem subcategoria')
        : 'Sem subcategoria';
    const selectedMerchantLabel = merchantId
        ? (eligibleMerchants.find((m) => m.id === merchantId)?.name ?? 'Nenhum')
        : 'Nenhum';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? 'Editar recorrência' : 'Nova recorrência / assinatura'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditing
                            ? 'Alterações afetam apenas gerações futuras, preservando lançamentos já criados.'
                            : 'Configure contas fixas, despesas variáveis estimadas, assinaturas ou receitas mensais.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {formError && (
                        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                            {formError}
                        </div>
                    )}

                    {/* Tipo e Descrição */}
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                            <Label>Tipo</Label>
                            <Select
                                value={type}
                                disabled={isEditing}
                                onValueChange={(value) => {
                                    if (value === 'INCOME' || value === 'EXPENSE') {
                                        handleTypeChange(value);
                                    }
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>
                                        {type === 'INCOME' ? 'Receita' : 'Despesa'}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="EXPENSE">Despesa</SelectItem>
                                    <SelectItem value="INCOME">Receita</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="rec-description">Descrição</Label>
                            <Input
                                id="rec-description"
                                placeholder="Ex.: Condomínio, Spotify, Conta de Luz, Salário"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* Valor, Dia e Natureza */}
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                            <Label htmlFor="rec-amount">Valor previsto (R$)</Label>
                            <Input
                                id="rec-amount"
                                inputMode="decimal"
                                placeholder="0,00"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="rec-day">Dia do mês (1 a 31)</Label>
                            <Input
                                id="rec-day"
                                type="number"
                                min={1}
                                max={31}
                                value={dayOfMonth}
                                onChange={(e) => setDayOfMonth(e.target.value)}
                                required
                            />
                        </div>

                        {type === 'EXPENSE' ? (
                            <div className="space-y-2">
                                <Label>Natureza do custo</Label>
                                <Select
                                    value={costNature}
                                    onValueChange={(value) => {
                                        if (value) setCostNature(value as CostNature);
                                    }}
                                >
                                    <SelectTrigger className="w-full min-w-0">
                                        <SelectValue>{COST_NATURE_LABELS[costNature]}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {COST_NATURES.map((nature) => (
                                            <SelectItem key={nature} value={nature}>
                                                {COST_NATURE_LABELS[nature]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <div className="flex items-end pb-2 text-xs text-muted-foreground">
                                Receitas recorrentes são geradas com natureza livre.
                            </div>
                        )}
                    </div>

                    {/* Conta e Estabelecimento */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Conta / Cartão</Label>
                            <Select
                                value={accountId}
                                onValueChange={(value) => setAccountId(value ?? '')}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Selecione a conta">
                                        {accountId ? selectedAccountLabel : 'Selecione a conta'}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {eligibleAccounts.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id}>
                                            {acc.name}
                                            {acc.type === 'CREDIT_CARD' ? ' (Cartão)' : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Estabelecimento (opcional)</Label>
                            <Select
                                value={merchantId || NONE_VALUE}
                                onValueChange={(value) =>
                                    handleMerchantChange(value ?? NONE_VALUE)
                                }
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Nenhum">
                                        {selectedMerchantLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NONE_VALUE}>Nenhum</SelectItem>
                                    {eligibleMerchants.map((merchant) => (
                                        <SelectItem key={merchant.id} value={merchant.id}>
                                            {merchant.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Categoria e Subcategoria */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Categoria</Label>
                            <Select
                                value={categoryId}
                                onValueChange={(value) => handleCategoryChange(value ?? '')}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Selecione a categoria">
                                        {categoryId
                                            ? selectedCategoryLabel
                                            : 'Selecione a categoria'}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {eligibleCategories.map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Subcategoria (opcional)</Label>
                            <Select
                                value={subcategoryId || NONE_VALUE}
                                disabled={!categoryId || eligibleSubcategories.length === 0}
                                onValueChange={(value) =>
                                    setSubcategoryId(
                                        !value || value === NONE_VALUE ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Sem subcategoria">
                                        {selectedSubcategoryLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NONE_VALUE}>Sem subcategoria</SelectItem>
                                    {eligibleSubcategories.map((sub) => (
                                        <SelectItem key={sub.id} value={sub.id}>
                                            {sub.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Vigência e Lembrete de cancelamento */}
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                            <Label htmlFor="rec-start">Início da vigência</Label>
                            <Input
                                id="rec-start"
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="rec-end">Término (opcional)</Label>
                            <Input
                                id="rec-end"
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="rec-reminder">Lembrete cancelar</Label>
                            <Input
                                id="rec-reminder"
                                type="date"
                                value={cancelReminderDate}
                                disabled={type === 'INCOME'}
                                onChange={(e) => setCancelReminderDate(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Flag de valor variável */}
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/40 p-3 text-sm">
                        <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                            checked={isVariableAmount}
                            onChange={(e) => setIsVariableAmount(e.target.checked)}
                        />
                        <div>
                            <span className="font-medium">
                                Valor variável / estimado (ex.: Luz, Gás, Combustível)
                            </span>
                            <p className="text-xs text-muted-foreground">
                                Ao gerar o mês, o lançamento será criado com uma nota lembrando
                                de confirmar o valor real da conta.
                            </p>
                        </div>
                    </label>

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
                            {isEditing ? 'Salvar alterações' : 'Criar recorrência'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}