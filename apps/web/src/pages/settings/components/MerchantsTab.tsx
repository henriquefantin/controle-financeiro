import { useEffect, useMemo, useState } from 'react';
import {
    Archive,
    ArchiveRestore,
    Pencil,
    Plus,
    Search,
    Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
    useArchiveMerchant,
    useCreateMerchant,
    useSettingsCategories,
    useSettingsMerchants,
    useUpdateMerchant,
} from '@/hooks/useSettings';
import { getApiErrorMessage } from '@/lib/format';
import type { Merchant } from '@/types/merchant';

const NONE_VALUE = 'NONE';

export function MerchantsTab() {
    const [searchInput, setSearchInput] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [includeArchived, setIncludeArchived] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingMerchant, setEditingMerchant] = useState<Merchant | null>(null);
    const [name, setName] = useState('');
    const [selectedCategoryId, setSelectedCategoryId] =
        useState<string>(NONE_VALUE);
    const [selectedSubcategoryId, setSelectedSubcategoryId] =
        useState<string>(NONE_VALUE);
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const { data: merchants = [], isLoading } = useSettingsMerchants({
        includeArchived,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
    });

    // Apenas categorias/subcategorias ativas para vínculo de auto-sugestão
    const { data: activeCategories = [] } = useSettingsCategories({
        includeArchived: false,
    });

    const createMutation = useCreateMerchant();
    const updateMutation = useUpdateMerchant();
    const archiveMutation = useArchiveMerchant();

    const selectedCategory = useMemo(
        () => activeCategories.find((c) => c.id === selectedCategoryId) ?? null,
        [activeCategories, selectedCategoryId],
    );

    const availableSubcategories = selectedCategory?.subcategories ?? [];

    const selectedCategoryLabel = useMemo(() => {
        if (selectedCategoryId === NONE_VALUE) return 'Sem sugestão padrão';
        if (selectedCategory) return selectedCategory.name;
        if (
            editingMerchant?.defaultSubcategory?.category.id === selectedCategoryId
        ) {
            return `${editingMerchant.defaultSubcategory.category.name} (arquivada)`;
        }
        return 'Selecione uma categoria';
    }, [editingMerchant, selectedCategory, selectedCategoryId]);

    const selectedSubcategoryLabel = useMemo(() => {
        if (selectedSubcategoryId === NONE_VALUE)
            return 'Selecione uma subcategoria';
        const found = availableSubcategories.find(
            (s) => s.id === selectedSubcategoryId,
        );
        if (found) return found.name;
        if (editingMerchant?.defaultSubcategory?.id === selectedSubcategoryId) {
            return `${editingMerchant.defaultSubcategory.name} (arquivada)`;
        }
        return 'Selecione uma subcategoria';
    }, [availableSubcategories, editingMerchant, selectedSubcategoryId]);

    function openCreateModal() {
        setEditingMerchant(null);
        setName('');
        setSelectedCategoryId(NONE_VALUE);
        setSelectedSubcategoryId(NONE_VALUE);
        setFormError(null);
        setModalOpen(true);
    }

    function openEditModal(merchant: Merchant) {
        setEditingMerchant(merchant);
        setName(merchant.name);
        if (merchant.defaultSubcategory) {
            setSelectedCategoryId(merchant.defaultSubcategory.category.id);
            setSelectedSubcategoryId(merchant.defaultSubcategory.id);
        } else {
            setSelectedCategoryId(NONE_VALUE);
            setSelectedSubcategoryId(NONE_VALUE);
        }
        setFormError(null);
        setModalOpen(true);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setFormError(null);

        const trimmedName = name.trim();
        if (trimmedName.length < 2) {
            setFormError('Nome deve ter pelo menos 2 caracteres.');
            return;
        }

        if (
            selectedCategoryId !== NONE_VALUE &&
            selectedSubcategoryId === NONE_VALUE
        ) {
            setFormError(
                'Escolha uma subcategoria ou selecione "Sem sugestão padrão".',
            );
            return;
        }

        const defaultSubcategoryId =
            selectedCategoryId === NONE_VALUE || selectedSubcategoryId === NONE_VALUE
                ? null
                : selectedSubcategoryId;

        try {
            if (editingMerchant) {
                await updateMutation.mutateAsync({
                    id: editingMerchant.id,
                    payload: {
                        name: trimmedName,
                        defaultSubcategoryId,
                    },
                });
                toast.success('Estabelecimento atualizado.');
            } else {
                await createMutation.mutateAsync({
                    name: trimmedName,
                    defaultSubcategoryId,
                });
                toast.success('Estabelecimento cadastrado.');
            }
            setModalOpen(false);
        } catch (error) {
            setFormError(getApiErrorMessage(error));
        }
    }

    async function handleToggleArchive(merchant: Merchant) {
        try {
            await archiveMutation.mutateAsync({
                id: merchant.id,
                isArchived: !merchant.isArchived,
            });
            toast.success(
                merchant.isArchived
                    ? `Estabelecimento "${merchant.name}" reativado.`
                    : `Estabelecimento "${merchant.name}" arquivado.`,
            );
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    return (
        <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle>Estabelecimentos</CardTitle>
                    <CardDescription>
                        Cadastre locais frequentes (ex.: Zat, Bom Paladar, Panvel) e defina
                        a subcategoria padrão para preenchimento automático nos lançamentos.
                    </CardDescription>
                </div>
                <Button onClick={openCreateModal}>
                    <Plus className="mr-2 h-4 w-4" />
                    Novo estabelecimento
                </Button>
            </CardHeader>

            <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Buscar estabelecimento..."
                            className="pl-9"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                        />
                    </div>

                    <Button
                        variant={includeArchived ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => setIncludeArchived((prev) => !prev)}
                    >
                        {includeArchived ? 'Ocultar arquivados' : 'Mostrar arquivados'}
                    </Button>
                </div>

                {isLoading ? (
                    <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : merchants.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Nenhum estabelecimento encontrado.
                    </div>
                ) : (
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Estabelecimento</TableHead>
                                    <TableHead>Auto-sugestão (Categoria › Subcategoria)</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Ações</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {merchants.map((merchant) => (
                                    <TableRow
                                        key={merchant.id}
                                        className={merchant.isArchived ? 'opacity-60' : undefined}
                                    >
                                        <TableCell className="font-medium">
                                            {merchant.name}
                                        </TableCell>
                                        <TableCell>
                                            {merchant.defaultSubcategory ? (
                                                <div className="inline-flex items-center gap-2 text-sm">
                                                    <span
                                                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                        style={{
                                                            backgroundColor:
                                                                merchant.defaultSubcategory.category.color,
                                                        }}
                                                    />
                                                    <span>
                                                        {merchant.defaultSubcategory.category.name} ›{' '}
                                                        {merchant.defaultSubcategory.name}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">
                                                    Sem sugestão padrão
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={merchant.isArchived ? 'secondary' : 'outline'}
                                            >
                                                {merchant.isArchived ? 'Arquivado' : 'Ativo'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Editar"
                                                    onClick={() => openEditModal(merchant)}
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title={
                                                        merchant.isArchived ? 'Reativar' : 'Arquivar'
                                                    }
                                                    disabled={archiveMutation.isPending}
                                                    onClick={() => handleToggleArchive(merchant)}
                                                >
                                                    {merchant.isArchived ? (
                                                        <ArchiveRestore className="h-4 w-4 text-emerald-600" />
                                                    ) : (
                                                        <Archive className="h-4 w-4 text-muted-foreground" />
                                                    )}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>

            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingMerchant
                                ? 'Editar estabelecimento'
                                : 'Novo estabelecimento'}
                        </DialogTitle>
                        <DialogDescription>
                            Vincule uma subcategoria padrão opcional para agilizar novos
                            lançamentos.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="merchant-name">Nome</Label>
                            <Input
                                id="merchant-name"
                                placeholder="Ex.: Bom Paladar, Zat, Panvel"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 text-primary" />
                                Categoria padrão (opcional)
                            </Label>
                            <Select
                                value={selectedCategoryId}
                                onValueChange={(value) => {
                                    if (value === null) return;
                                    setSelectedCategoryId(value);
                                    setSelectedSubcategoryId(NONE_VALUE);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{selectedCategoryLabel}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NONE_VALUE}>
                                        Sem sugestão padrão
                                    </SelectItem>
                                    {activeCategories.map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {selectedCategoryId !== NONE_VALUE && (
                            <div className="space-y-2">
                                <Label>Subcategoria padrão</Label>
                                <Select
                                    value={selectedSubcategoryId}
                                    disabled={availableSubcategories.length === 0}
                                    onValueChange={(value) => {
                                        if (value !== null) setSelectedSubcategoryId(value);
                                    }}
                                >
                                    <SelectTrigger className="w-full min-w-0">
                                        <SelectValue>{selectedSubcategoryLabel}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableSubcategories.map((sub) => (
                                            <SelectItem key={sub.id} value={sub.id}>
                                                {sub.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {availableSubcategories.length === 0 && (
                                    <p className="text-xs text-muted-foreground">
                                        Esta categoria ainda não possui subcategorias ativas.
                                    </p>
                                )}
                            </div>
                        )}

                        {formError && (
                            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {formError}
                            </p>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={createMutation.isPending || updateMutation.isPending}
                            >
                                Salvar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}