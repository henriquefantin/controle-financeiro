import { useEffect, useMemo, useState } from 'react';
import { Loader2, Target } from 'lucide-react';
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
import { useUpsertBudget } from '@/hooks/useBudgets';
import { centsToInputString, parseCurrencyToCents } from '@/lib/format';
import type { BudgetItem } from '@/types/budget';
import type { Category } from '@/types/category';
import { formatMonthYearLabel } from '../constants';

interface BudgetFormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    year: number;
    month: number;
    categories: Category[];
    editingBudget: BudgetItem | null;
}

export function BudgetFormModal({
    open,
    onOpenChange,
    year,
    month,
    categories,
    editingBudget,
}: BudgetFormModalProps) {
    const upsertMutation = useUpsertBudget();

    const [categoryId, setCategoryId] = useState('');
    const [subcategoryId, setSubcategoryId] = useState('NONE');
    const [amountInput, setAmountInput] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const isEditing = Boolean(editingBudget);

    const selectedCategory = useMemo(
        () => categories.find((cat) => cat.id === categoryId) ?? null,
        [categories, categoryId],
    );

    const availableSubcategories = useMemo(
        () =>
            (selectedCategory?.subcategories ?? []).filter((sub) => !sub.isArchived),
        [selectedCategory],
    );

    const selectedCategoryLabel = isEditing
        ? editingBudget?.category.name ?? 'Categoria'
        : selectedCategory?.name ?? 'Selecione uma categoria';

    const selectedSubcategoryLabel = useMemo(() => {
        if (isEditing) {
            return (
                editingBudget?.subcategory?.name ??
                'Categoria inteira (todas as subcategorias)'
            );
        }
        if (subcategoryId === 'NONE') {
            return 'Categoria inteira (todas as subcategorias)';
        }
        return (
            availableSubcategories.find((sub) => sub.id === subcategoryId)?.name ??
            'Categoria inteira (todas as subcategorias)'
        );
    }, [isEditing, editingBudget, subcategoryId, availableSubcategories]);

    useEffect(() => {
        if (!open) return;

        setFormError(null);

        if (editingBudget) {
            setCategoryId(editingBudget.categoryId);
            setSubcategoryId(editingBudget.subcategoryId ?? 'NONE');
            setAmountInput(centsToInputString(editingBudget.plannedAmountCents));
        } else {
            setCategoryId(categories[0]?.id ?? '');
            setSubcategoryId('NONE');
            setAmountInput('');
        }
    }, [open, editingBudget, categories]);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setFormError(null);

        if (!categoryId) {
            setFormError('Selecione uma categoria de despesa.');
            return;
        }

        const plannedAmountCents = parseCurrencyToCents(amountInput);
        if (plannedAmountCents <= 0) {
            setFormError('Informe um valor planejado maior que R$ 0,00.');
            return;
        }

        try {
            await upsertMutation.mutateAsync({
                referenceYear: year,
                referenceMonth: month,
                categoryId,
                subcategoryId: subcategoryId === 'NONE' ? null : subcategoryId,
                plannedAmountCents,
            });
            onOpenChange(false);
        } catch {
            // Toast de erro já exibido pelo hook useUpsertBudget
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!upsertMutation.isPending) onOpenChange(nextOpen);
            }}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Target className="h-5 w-5 text-primary" />
                        {isEditing ? 'Editar teto mensal' : 'Novo orçamento mensal'}
                    </DialogTitle>
                    <DialogDescription>
                        Competência:{' '}
                        <strong className="text-foreground">
                            {formatMonthYearLabel(year, month)}
                        </strong>
                        . Caso já exista um teto para a mesma combinação neste mês, o valor
                        será atualizado automaticamente.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label>Categoria de Despesa</Label>
                        <Select
                            value={categoryId}
                            disabled={isEditing || categories.length === 0}
                            onValueChange={(value) => {
                                if (value !== null) {
                                    setCategoryId(value);
                                    setSubcategoryId('NONE');
                                }
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue placeholder="Selecione uma categoria">
                                    {selectedCategoryLabel}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map((category) => (
                                    <SelectItem key={category.id} value={category.id}>
                                        <span className="flex items-center gap-2">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{ backgroundColor: category.color }}
                                            />
                                            <span>{category.name}</span>
                                        </span>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Escopo / Subcategoria</Label>
                        <Select
                            value={subcategoryId}
                            disabled={isEditing || !categoryId}
                            onValueChange={(value) => {
                                if (value !== null) setSubcategoryId(value);
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue placeholder="Categoria inteira">
                                    {selectedSubcategoryLabel}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="NONE">
                                    Categoria inteira (todas as subcategorias)
                                </SelectItem>
                                {availableSubcategories.map((sub) => (
                                    <SelectItem key={sub.id} value={sub.id}>
                                        {sub.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                            Deixe em &quot;Categoria inteira&quot; para acompanhar o total
                            somado com breakdown interno por subcategoria.
                        </p>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="budget-planned-amount">Valor Planejado (R$)</Label>
                        <Input
                            id="budget-planned-amount"
                            inputMode="decimal"
                            placeholder="Ex.: 1.500,00"
                            value={amountInput}
                            onChange={(e) => setAmountInput(e.target.value)}
                            autoFocus
                            required
                        />
                    </div>

                    {formError && (
                        <p className="text-sm font-medium text-rose-600">{formError}</p>
                    )}

                    <DialogFooter className="gap-2 sm:gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={upsertMutation.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={upsertMutation.isPending}>
                            {upsertMutation.isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {isEditing ? 'Salvar alteração' : 'Salvar orçamento'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}