import { useEffect, useState } from 'react';
import { Layers, Loader2, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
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
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
    useDeleteInstallmentGroup,
    useInstallmentGroup,
    useUpdateInstallmentGroup,
} from '@/hooks/useTransactions';
import {
    centsToInputString,
    formatCurrency,
    formatDateBR,
    parseCurrencyToCents,
} from '@/lib/format';
import type { Category } from '@/types/category';
import type { CostNature } from '@/types/transaction';
import { COST_NATURE_LABELS, TRANSACTION_STATUS_LABELS } from '../constants';

interface InstallmentGroupModalProps {
    groupId: string | null;
    onClose: () => void;
    categories: Category[];
}

export function InstallmentGroupModal({
    groupId,
    onClose,
    categories,
}: InstallmentGroupModalProps) {
    const { data, isLoading } = useInstallmentGroup(groupId);
    const updateGroupMutation = useUpdateInstallmentGroup();
    const deleteGroupMutation = useDeleteInstallmentGroup();

    const [description, setDescription] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [subcategoryId, setSubcategoryId] = useState('NONE');
    const [costNature, setCostNature] = useState<CostNature>('VARIABLE');
    const [pendingAmountInput, setPendingAmountInput] = useState('');
    const [deleteScopeToConfirm, setDeleteScopeToConfirm] = useState<'pending' | 'all' | null>(null);

    const expenseCategories = categories.filter((cat) => cat.type === 'EXPENSE');
    const selectedCategory = expenseCategories.find((c) => c.id === categoryId) ?? null;
    const availableSubcategories = selectedCategory?.subcategories ?? [];
    const selectedSubcategory = availableSubcategories.find((s) => s.id === subcategoryId) ?? null;

    const subcategoryLabel = subcategoryId === 'NONE' || !selectedSubcategory ? 'Sem subcategoria' : selectedSubcategory.name;

    useEffect(() => {
        if (!data) return;

        const firstPending =
            data.transactions.find((t) => t.status === 'PENDING') ??
            data.transactions[0];

        setDescription(data.installmentGroup.description);
        setCategoryId(firstPending?.categoryId ?? '');
        setSubcategoryId(firstPending?.subcategoryId ?? 'NONE');
        setCostNature(firstPending?.costNature ?? 'VARIABLE');
        setPendingAmountInput(
            firstPending ? centsToInputString(firstPending.amountCents) : '',
        );
    }, [data]);

    async function handleSavePending(event: React.FormEvent) {
        event.preventDefault();
        if (!groupId || !data) return;

        const pendingAmountCents = parseCurrencyToCents(pendingAmountInput);

        await updateGroupMutation.mutateAsync({
            id: groupId,
            payload: {
                description: description.trim(),
                ...(categoryId && { categoryId }),
                subcategoryId: subcategoryId === 'NONE' ? null : subcategoryId,
                costNature,
                ...(pendingAmountCents > 0 && {
                    pendingInstallmentAmountCents: pendingAmountCents,
                }),
            },
        });
    }

    async function handleConfirmDelete() {
        if (!groupId || !deleteScopeToConfirm) return;

        try {
            await deleteGroupMutation.mutateAsync({
                id: groupId,
                scope: deleteScopeToConfirm,
            });
            setDeleteScopeToConfirm(null);
            onClose();
        } catch {
            // Toast de erro já exibido pelo hook useDeleteInstallmentGroup
        }
    }

    const group = data?.installmentGroup;
    const transactions = data?.transactions ?? [];
    const hasPending = (group?.pendingCount ?? 0) > 0;
    const hasPaid = (group?.paidCount ?? 0) > 0;

    return (
        <Dialog open={Boolean(groupId)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Layers className="h-5 w-5 text-primary" />
                        Detalhes do Parcelamento
                    </DialogTitle>
                    <DialogDescription>
                        Visualize todas as parcelas X/Y e edite ou remova parcelas pendentes
                        sem alterar o histórico já pago.
                    </DialogDescription>
                </DialogHeader>

                {isLoading || !group ? (
                    <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Carregando parcelamento...
                    </div>
                ) : (
                    <div className="space-y-5">
                        {/* Resumo */}
                        <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-4">
                            <div>
                                <p className="text-xs text-muted-foreground">Compra</p>
                                <p className="font-medium">{formatDateBR(group.purchaseDate)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Total</p>
                                <p className="font-semibold">
                                    {formatCurrency(group.totalAmountCents)}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Parcelas pagas</p>
                                <p className="font-medium text-emerald-600">
                                    {group.paidCount} / {group.totalInstallments}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground">Pendentes</p>
                                <p className="font-medium text-amber-600">
                                    {group.pendingCount}
                                </p>
                            </div>
                        </div>

                        {/* Edição em lote das parcelas PENDING */}
                        {hasPending && (
                            <form
                                onSubmit={handleSavePending}
                                className="space-y-3 rounded-lg border p-4"
                            >
                                <p className="text-sm font-semibold">
                                    Editar apenas parcelas pendentes ({group.pendingCount})
                                </p>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="ig-desc">Descrição</Label>
                                        <Input
                                            id="ig-desc"
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="ig-amount">
                                            Novo valor por parcela pendente (R$)
                                        </Label>
                                        <Input
                                            id="ig-amount"
                                            inputMode="decimal"
                                            value={pendingAmountInput}
                                            onChange={(e) => setPendingAmountInput(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="space-y-1 min-w-0">
                                        <Label>Categoria</Label>
                                        <Select
                                            value={categoryId}
                                            onValueChange={(value) => {
                                                if (!value) return;
                                                setCategoryId(value);
                                                setSubcategoryId('NONE');
                                            }}
                                        >
                                            <SelectTrigger className="w-full min-w-0">
                                                <SelectValue
                                                    placeholder="Categoria"
                                                    className="truncate"
                                                >
                                                    {selectedCategory?.name}
                                                </SelectValue>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {expenseCategories.map((cat) => (
                                                    <SelectItem key={cat.id} value={cat.id}>
                                                        {cat.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1 min-w-0">
                                        <Label>Subcategoria</Label>
                                        <Select
                                            value={subcategoryId}
                                            onValueChange={(value) =>
                                                setSubcategoryId(value ?? 'NONE')
                                            }
                                            disabled={availableSubcategories.length === 0}
                                        >
                                            <SelectTrigger className="w-full min-w-0">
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

                                    <div className="space-y-1 min-w-0">
                                        <Label>Natureza</Label>
                                        <Select
                                            value={costNature}
                                            onValueChange={(value) => {
                                                if (value) setCostNature(value as CostNature);
                                            }}
                                        >
                                            <SelectTrigger className="w-full min-w-0">
                                                <SelectValue className="truncate">
                                                    {COST_NATURE_LABELS[costNature]}
                                                </SelectValue>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.entries(COST_NATURE_LABELS).map(([k, label]) => (
                                                    <SelectItem key={k} value={k}>
                                                        {label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={updateGroupMutation.isPending}
                                    >
                                        {updateGroupMutation.isPending && (
                                            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                        )}
                                        Atualizar parcelas pendentes
                                    </Button>
                                </div>
                            </form>
                        )}

                        {/* Lista de parcelas */}
                        <div className="space-y-2">
                            <p className="text-sm font-semibold">Parcelas geradas</p>
                            <div className="max-h-60 divide-y overflow-y-auto rounded-lg border">
                                {transactions.map((tx) => (
                                    <div
                                        key={tx.id}
                                        className="flex items-center justify-between px-3 py-2 text-sm"
                                    >
                                        <div className="flex items-center gap-3">
                                            <Badge variant="outline" className="font-mono text-xs">
                                                {tx.installmentNumber}/{tx.totalInstallments}
                                            </Badge>
                                            <div>
                                                <p className="font-medium">
                                                    Venc. {formatDateBR(tx.dueDate)}
                                                </p>
                                                {tx.invoice && (
                                                    <p className="text-xs text-muted-foreground">
                                                        Fatura{' '}
                                                        {String(tx.invoice.referenceMonth).padStart(2, '0')}/
                                                        {tx.invoice.referenceYear}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <Badge
                                                variant={
                                                    tx.status === 'PAID' ? 'default' : 'secondary'
                                                }
                                                className={
                                                    tx.status === 'PAID'
                                                        ? 'bg-emerald-600 text-white'
                                                        : ''
                                                }
                                            >
                                                {TRANSACTION_STATUS_LABELS[tx.status]}
                                            </Badge>
                                            <span className="font-semibold">
                                                {formatCurrency(tx.amountCents)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Ações de exclusão segura */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                            <div className="flex flex-wrap gap-2">
                                {hasPending && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                        disabled={deleteGroupMutation.isPending}
                                        onClick={() => setDeleteScopeToConfirm('pending')}
                                    >
                                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                        Remover pendentes
                                    </Button>
                                )}

                                {!hasPaid && (
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={deleteGroupMutation.isPending}
                                        onClick={() => setDeleteScopeToConfirm('all')}
                                    >
                                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                        Excluir parcelamento inteiro
                                    </Button>
                                )}
                            </div>

                            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                                Fechar
                            </Button>
                        </div>
                        
                        <ConfirmDialog
                            open={Boolean(deleteScopeToConfirm)}
                            onOpenChange={(open) => {
                                if (!open) setDeleteScopeToConfirm(null);
                            }}
                            variant="destructive"
                            title={
                                deleteScopeToConfirm === 'all'
                                    ? 'Excluir parcelamento inteiro'
                                    : 'Remover parcelas pendentes'
                            }
                            description={
                                deleteScopeToConfirm === 'all'
                                    ? 'Todas as parcelas deste parcelamento serão excluídas permanentemente.'
                                    : 'Apenas as parcelas pendentes serão removidas. O histórico das parcelas já pagas será preservado.'
                            }
                            confirmLabel={
                                deleteScopeToConfirm === 'all'
                                    ? 'Excluir tudo'
                                    : 'Remover pendentes'
                            }
                            isLoading={deleteGroupMutation.isPending}
                            onConfirm={handleConfirmDelete}
                        />
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}