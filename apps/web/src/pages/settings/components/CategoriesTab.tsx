import { useState } from 'react';
import {
    Archive,
    ArchiveRestore,
    ChevronDown,
    ChevronRight,
    Pencil,
    Plus,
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
    useArchiveCategory,
    useArchiveSubcategory,
    useCreateCategory,
    useCreateSubcategory,
    useSettingsCategories,
    useUpdateCategory,
    useUpdateSubcategory,
} from '@/hooks/useSettings';
import { getApiErrorMessage } from '@/lib/format';
import type { Category, CategoryType, Subcategory } from '@/types/category';

const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
    EXPENSE: 'Despesa',
    INCOME: 'Receita',
};

const COLOR_PRESETS = [
    '#ef4444',
    '#f97316',
    '#eab308',
    '#10b981',
    '#06b6d4',
    '#3b82f6',
    '#8b5cf6',
    '#ec4899',
    '#64748b',
];

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function CategoriesTab() {
    const [typeFilter, setTypeFilter] = useState<'ALL' | CategoryType>('ALL');
    const [includeArchived, setIncludeArchived] = useState(false);
    const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

    // Modal Categoria
    const [categoryModalOpen, setCategoryModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [catName, setCatName] = useState('');
    const [catType, setCatType] = useState<CategoryType>('EXPENSE');
    const [catColor, setCatColor] = useState('#3b82f6');
    const [catIcon, setCatIcon] = useState('');
    const [catError, setCatError] = useState<string | null>(null);

    // Modal Subcategoria
    const [subModalOpen, setSubModalOpen] = useState(false);
    const [parentCategory, setParentCategory] = useState<Category | null>(null);
    const [editingSubcategory, setEditingSubcategory] =
        useState<Subcategory | null>(null);
    const [subName, setSubName] = useState('');
    const [subError, setSubError] = useState<string | null>(null);

    const { data: categories = [], isLoading } = useSettingsCategories({
        includeArchived,
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
    });

    const createCategoryMutation = useCreateCategory();
    const updateCategoryMutation = useUpdateCategory();
    const archiveCategoryMutation = useArchiveCategory();

    const createSubcategoryMutation = useCreateSubcategory();
    const updateSubcategoryMutation = useUpdateSubcategory();
    const archiveSubcategoryMutation = useArchiveSubcategory();

    function toggleCollapse(categoryId: string) {
        setCollapsedIds((prev) => ({
            ...prev,
            [categoryId]: !prev[categoryId],
        }));
    }

    function openCreateCategory() {
        setEditingCategory(null);
        setCatName('');
        setCatType(typeFilter === 'INCOME' ? 'INCOME' : 'EXPENSE');
        setCatColor('#3b82f6');
        setCatIcon('');
        setCatError(null);
        setCategoryModalOpen(true);
    }

    function openEditCategory(category: Category) {
        setEditingCategory(category);
        setCatName(category.name);
        setCatType(category.type);
        setCatColor(category.color);
        setCatIcon(category.icon ?? '');
        setCatError(null);
        setCategoryModalOpen(true);
    }

    async function handleSaveCategory(e: React.FormEvent) {
        e.preventDefault();
        setCatError(null);

        const trimmedName = catName.trim();
        if (trimmedName.length < 2) {
            setCatError('Nome deve ter pelo menos 2 caracteres.');
            return;
        }

        if (!HEX_COLOR_REGEX.test(catColor.trim())) {
            setCatError('Informe uma cor hexadecimal válida (ex.: #3b82f6).');
            return;
        }

        const iconValue = catIcon.trim() || null;

        try {
            if (editingCategory) {
                await updateCategoryMutation.mutateAsync({
                    id: editingCategory.id,
                    payload: {
                        name: trimmedName,
                        color: catColor.trim(),
                        icon: iconValue,
                    },
                });
                toast.success('Categoria atualizada.');
            } else {
                await createCategoryMutation.mutateAsync({
                    name: trimmedName,
                    type: catType,
                    color: catColor.trim(),
                    icon: iconValue,
                });
                toast.success('Categoria criada.');
            }
            setCategoryModalOpen(false);
        } catch (error) {
            setCatError(getApiErrorMessage(error));
        }
    }

    async function handleToggleArchiveCategory(category: Category) {
        try {
            await archiveCategoryMutation.mutateAsync({
                id: category.id,
                isArchived: !category.isArchived,
            });
            toast.success(
                category.isArchived
                    ? `Categoria "${category.name}" reativada.`
                    : `Categoria "${category.name}" arquivada.`,
            );
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    function openCreateSubcategory(category: Category) {
        setParentCategory(category);
        setEditingSubcategory(null);
        setSubName('');
        setSubError(null);
        setSubModalOpen(true);
    }

    function openEditSubcategory(category: Category, subcategory: Subcategory) {
        setParentCategory(category);
        setEditingSubcategory(subcategory);
        setSubName(subcategory.name);
        setSubError(null);
        setSubModalOpen(true);
    }

    async function handleSaveSubcategory(e: React.FormEvent) {
        e.preventDefault();
        if (!parentCategory) return;
        setSubError(null);

        const trimmedName = subName.trim();
        if (trimmedName.length < 2) {
            setSubError('Nome deve ter pelo menos 2 caracteres.');
            return;
        }

        try {
            if (editingSubcategory) {
                await updateSubcategoryMutation.mutateAsync({
                    categoryId: parentCategory.id,
                    subcategoryId: editingSubcategory.id,
                    payload: { name: trimmedName },
                });
                toast.success('Subcategoria atualizada.');
            } else {
                await createSubcategoryMutation.mutateAsync({
                    categoryId: parentCategory.id,
                    payload: { name: trimmedName },
                });
                toast.success('Subcategoria criada.');
            }
            setSubModalOpen(false);
        } catch (error) {
            setSubError(getApiErrorMessage(error));
        }
    }

    async function handleToggleArchiveSubcategory(
        category: Category,
        subcategory: Subcategory,
    ) {
        try {
            await archiveSubcategoryMutation.mutateAsync({
                categoryId: category.id,
                subcategoryId: subcategory.id,
                isArchived: !subcategory.isArchived,
            });
            toast.success(
                subcategory.isArchived
                    ? `Subcategoria "${subcategory.name}" reativada.`
                    : `Subcategoria "${subcategory.name}" arquivada.`,
            );
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    return (
        <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle>Categorias e Subcategorias</CardTitle>
                    <CardDescription>
                        Estruture sua taxonomia financeira (ex.: Alimentação › Mercado,
                        Marmita, Lanche) com cores para os gráficos.
                    </CardDescription>
                </div>
                <Button onClick={openCreateCategory}>
                    <Plus className="mr-2 h-4 w-4" />
                    Nova categoria
                </Button>
            </CardHeader>

            <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="w-full sm:w-52">
                        <Select
                            value={typeFilter}
                            onValueChange={(value) => {
                                if (value !== null)
                                    setTypeFilter(value as 'ALL' | CategoryType);
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>
                                    {typeFilter === 'ALL'
                                        ? 'Receitas e Despesas'
                                        : CATEGORY_TYPE_LABELS[typeFilter]}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Receitas e Despesas</SelectItem>
                                <SelectItem value="EXPENSE">Despesa</SelectItem>
                                <SelectItem value="INCOME">Receita</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <Button
                        variant={includeArchived ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => setIncludeArchived((prev) => !prev)}
                    >
                        {includeArchived ? 'Ocultar arquivadas' : 'Mostrar arquivadas'}
                    </Button>
                </div>

                {isLoading ? (
                    <div className="space-y-3">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </div>
                ) : categories.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Nenhuma categoria encontrada.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {categories.map((category) => {
                            const isCollapsed = Boolean(collapsedIds[category.id]);

                            return (
                                <div
                                    key={category.id}
                                    className={`rounded-lg border bg-card ${category.isArchived ? 'opacity-65' : ''
                                        }`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:px-4">
                                        <button
                                            type="button"
                                            className="flex items-center gap-2.5 text-left"
                                            onClick={() => toggleCollapse(category.id)}
                                        >
                                            {isCollapsed ? (
                                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                            ) : (
                                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                            )}
                                            <span
                                                className="h-3.5 w-3.5 shrink-0 rounded-full border"
                                                style={{ backgroundColor: category.color }}
                                            />
                                            <span className="font-medium">{category.name}</span>
                                            <Badge
                                                variant={
                                                    category.type === 'INCOME' ? 'default' : 'outline'
                                                }
                                                className={
                                                    category.type === 'INCOME'
                                                        ? 'bg-emerald-600 hover:bg-emerald-600'
                                                        : undefined
                                                }
                                            >
                                                {CATEGORY_TYPE_LABELS[category.type]}
                                            </Badge>
                                            <span className="text-xs text-muted-foreground">
                                                ({category.subcategories.length} sub)
                                            </span>
                                            {category.isArchived && (
                                                <Badge variant="secondary">Arquivada</Badge>
                                            )}
                                        </button>

                                        <div className="flex items-center gap-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={category.isArchived}
                                                title={
                                                    category.isArchived
                                                        ? 'Reative a categoria para adicionar subcategorias'
                                                        : 'Adicionar subcategoria'
                                                }
                                                onClick={() => openCreateSubcategory(category)}
                                            >
                                                <Plus className="mr-1 h-3.5 w-3.5" />
                                                Subcategoria
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                title="Editar categoria"
                                                onClick={() => openEditCategory(category)}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                title={
                                                    category.isArchived
                                                        ? 'Reativar categoria'
                                                        : 'Arquivar categoria'
                                                }
                                                disabled={archiveCategoryMutation.isPending}
                                                onClick={() => handleToggleArchiveCategory(category)}
                                            >
                                                {category.isArchived ? (
                                                    <ArchiveRestore className="h-4 w-4 text-emerald-600" />
                                                ) : (
                                                    <Archive className="h-4 w-4 text-muted-foreground" />
                                                )}
                                            </Button>
                                        </div>
                                    </div>

                                    {!isCollapsed && (
                                        <div className="border-t bg-muted/20 px-4 py-2.5">
                                            {category.subcategories.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Nenhuma subcategoria cadastrada.
                                                </p>
                                            ) : (
                                                <div className="flex flex-wrap gap-2">
                                                    {category.subcategories.map((sub) => (
                                                        <div
                                                            key={sub.id}
                                                            className={`flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-sm ${sub.isArchived ? 'opacity-60 line-through' : ''
                                                                }`}
                                                        >
                                                            <span>{sub.name}</span>
                                                            <button
                                                                type="button"
                                                                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                                                title="Editar subcategoria"
                                                                onClick={() =>
                                                                    openEditSubcategory(category, sub)
                                                                }
                                                            >
                                                                <Pencil className="h-3 w-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                                                title={
                                                                    sub.isArchived
                                                                        ? 'Reativar subcategoria'
                                                                        : 'Arquivar subcategoria'
                                                                }
                                                                onClick={() =>
                                                                    handleToggleArchiveSubcategory(category, sub)
                                                                }
                                                            >
                                                                {sub.isArchived ? (
                                                                    <ArchiveRestore className="h-3 w-3 text-emerald-600" />
                                                                ) : (
                                                                    <Archive className="h-3 w-3" />
                                                                )}
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>

            {/* Modal de Categoria */}
            <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingCategory ? 'Editar categoria' : 'Nova categoria'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingCategory
                                ? 'O tipo (Receita/Despesa) é mantido fixo após a criação.'
                                : 'Crie uma categoria principal e escolha sua cor nos gráficos.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveCategory} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="cat-name">Nome</Label>
                            <Input
                                id="cat-name"
                                placeholder="Ex.: Alimentação, Moradia"
                                value={catName}
                                onChange={(e) => setCatName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Tipo</Label>
                            <Select
                                value={catType}
                                disabled={Boolean(editingCategory)}
                                onValueChange={(value) => {
                                    if (value !== null) setCatType(value as CategoryType);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{CATEGORY_TYPE_LABELS[catType]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="EXPENSE">Despesa</SelectItem>
                                    <SelectItem value="INCOME">Receita</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="cat-color">Cor</Label>
                            <div className="flex flex-wrap items-center gap-2">
                                {COLOR_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        aria-label={`Cor ${preset}`}
                                        className={`h-7 w-7 rounded-full border-2 transition-transform ${catColor.toLowerCase() === preset
                                                ? 'scale-110 border-foreground'
                                                : 'border-transparent'
                                            }`}
                                        style={{ backgroundColor: preset }}
                                        onClick={() => setCatColor(preset)}
                                    />
                                ))}
                                <Input
                                    id="cat-color"
                                    className="ml-auto w-28 font-mono text-xs"
                                    value={catColor}
                                    onChange={(e) => setCatColor(e.target.value)}
                                    placeholder="#3b82f6"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="cat-icon">Ícone (opcional)</Label>
                            <Input
                                id="cat-icon"
                                placeholder="Ex.: utensils, home, car, wallet"
                                value={catIcon}
                                onChange={(e) => setCatIcon(e.target.value)}
                            />
                        </div>

                        {catError && (
                            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {catError}
                            </p>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCategoryModalOpen(false)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    createCategoryMutation.isPending ||
                                    updateCategoryMutation.isPending
                                }
                            >
                                Salvar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal de Subcategoria */}
            <Dialog open={subModalOpen} onOpenChange={setSubModalOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>
                            {editingSubcategory ? 'Editar subcategoria' : 'Nova subcategoria'}
                        </DialogTitle>
                        <DialogDescription>
                            Categoria pai: <strong>{parentCategory?.name}</strong>
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveSubcategory} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="sub-name">Nome da subcategoria</Label>
                            <Input
                                id="sub-name"
                                placeholder="Ex.: Mercado, Marmita, Lanche"
                                value={subName}
                                onChange={(e) => setSubName(e.target.value)}
                                required
                            />
                        </div>

                        {subError && (
                            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {subError}
                            </p>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSubModalOpen(false)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    createSubcategoryMutation.isPending ||
                                    updateSubcategoryMutation.isPending
                                }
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