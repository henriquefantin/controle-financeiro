import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
    CostNature,
    TransactionStatus,
    TransactionType,
} from '@/types/transaction';
import {
    COST_NATURE_LABELS,
    TRANSACTION_STATUS_LABELS,
    TRANSACTION_TYPE_LABELS,
} from '../constants';

export interface TransactionsFilterState {
    search: string;
    type: TransactionType | 'ALL';
    status: TransactionStatus | 'ALL';
    costNature: CostNature | 'ALL';
    accountId: string;
    categoryId: string;
    subcategoryId: string;
    merchantId: string;
    ignoreMonth: boolean;
}

export const INITIAL_FILTER_STATE: TransactionsFilterState = {
    search: '',
    type: 'ALL',
    status: 'ALL',
    costNature: 'ALL',
    accountId: 'ALL',
    categoryId: 'ALL',
    subcategoryId: 'ALL',
    merchantId: 'ALL',
    ignoreMonth: false,
};

interface TransactionFiltersBarProps {
    filters: TransactionsFilterState;
    onChange: (next: TransactionsFilterState) => void;
    accounts: Account[];
    categories: Category[];
    merchants: Merchant[];
}

export function TransactionFiltersBar({
    filters,
    onChange,
    accounts,
    categories,
    merchants,
}: TransactionFiltersBarProps) {
    const selectedCategory =
        categories.find((category) => category.id === filters.categoryId) ?? null;
    const availableSubcategories = selectedCategory?.subcategories ?? [];

    const typeLabel =
        filters.type === 'ALL'
            ? 'Todos os tipos'
            : TRANSACTION_TYPE_LABELS[filters.type];

    const statusLabel =
        filters.status === 'ALL'
            ? 'Todos os status'
            : TRANSACTION_STATUS_LABELS[filters.status];

    const costNatureLabel =
        filters.costNature === 'ALL'
            ? 'Todas naturezas'
            : COST_NATURE_LABELS[filters.costNature];

    const accountLabel =
        filters.accountId === 'ALL'
            ? 'Todas as contas'
            : (accounts.find((acc) => acc.id === filters.accountId)?.name ??
                'Todas as contas');

    const subcategoryLabel =
        filters.subcategoryId === 'ALL'
            ? 'Todas subcategorias'
            : (availableSubcategories.find((sub) => sub.id === filters.subcategoryId)
                ?.name ?? 'Todas subcategorias');

    const merchantLabel =
        filters.merchantId === 'ALL'
            ? 'Todos estabelecimentos'
            : (merchants.find((m) => m.id === filters.merchantId)?.name ??
                'Todos estabelecimentos');

    const hasActiveFilters =
        filters.search.trim() !== '' ||
        filters.type !== 'ALL' ||
        filters.status !== 'ALL' ||
        filters.costNature !== 'ALL' ||
        filters.accountId !== 'ALL' ||
        filters.categoryId !== 'ALL' ||
        filters.subcategoryId !== 'ALL' ||
        filters.merchantId !== 'ALL' ||
        filters.ignoreMonth;

    function updateField<K extends keyof TransactionsFilterState>(
        field: K,
        value: TransactionsFilterState[K],
    ) {
        if (field === 'categoryId') {
            onChange({
                ...filters,
                categoryId: value as string,
                subcategoryId: 'ALL',
            });
            return;
        }

        onChange({
            ...filters,
            [field]: value,
        });
    }

    return (
        <Card>
            <CardContent className="space-y-3 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por descrição ou observação..."
                            value={filters.search}
                            onChange={(e) => updateField('search', e.target.value)}
                            className="pl-9"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant={filters.ignoreMonth ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => updateField('ignoreMonth', !filters.ignoreMonth)}
                        >
                            {filters.ignoreMonth ? 'Todos os meses' : 'Apenas mês atual'}
                        </Button>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onChange(INITIAL_FILTER_STATE)}
                            >
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Limpar
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    <Select
                        value={filters.type}
                        onValueChange={(value) =>
                            updateField('type', (value ?? 'ALL') as TransactionType | 'ALL')
                        }
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{typeLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todos os tipos</SelectItem>
                            {Object.entries(TRANSACTION_TYPE_LABELS).map(([key, label]) => (
                                <SelectItem key={key} value={key}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.status}
                        onValueChange={(value) =>
                            updateField(
                                'status',
                                (value ?? 'ALL') as TransactionStatus | 'ALL',
                            )
                        }
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{statusLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todos os status</SelectItem>
                            {Object.entries(TRANSACTION_STATUS_LABELS).map(([key, label]) => (
                                <SelectItem key={key} value={key}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.costNature}
                        onValueChange={(value) =>
                            updateField('costNature', (value ?? 'ALL') as CostNature | 'ALL')
                        }
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{costNatureLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todas naturezas</SelectItem>
                            {Object.entries(COST_NATURE_LABELS).map(([key, label]) => (
                                <SelectItem key={key} value={key}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.accountId}
                        onValueChange={(value) => updateField('accountId', value ?? 'ALL')}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{accountLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todas as contas</SelectItem>
                            {accounts.map((acc) => (
                                <SelectItem key={acc.id} value={acc.id}>
                                    {acc.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.categoryId}
                        onValueChange={(value) => updateField('categoryId', value ?? 'ALL')}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">
                                {selectedCategory ? (
                                    <span className="flex items-center gap-2 truncate">
                                        <span
                                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: selectedCategory.color }}
                                        />
                                        <span className="truncate">{selectedCategory.name}</span>
                                    </span>
                                ) : (
                                    'Todas categorias'
                                )}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todas categorias</SelectItem>
                            {categories.map((cat) => (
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

                    <Select
                        value={filters.subcategoryId}
                        onValueChange={(value) =>
                            updateField('subcategoryId', value ?? 'ALL')
                        }
                        disabled={
                            filters.categoryId === 'ALL' || availableSubcategories.length === 0
                        }
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{subcategoryLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todas subcategorias</SelectItem>
                            {availableSubcategories.map((sub) => (
                                <SelectItem key={sub.id} value={sub.id}>
                                    {sub.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.merchantId}
                        onValueChange={(value) => updateField('merchantId', value ?? 'ALL')}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue className="truncate">{merchantLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Todos estabelecimentos</SelectItem>
                            {merchants.map((merchant) => (
                                <SelectItem key={merchant.id} value={merchant.id}>
                                    {merchant.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </CardContent>
        </Card>
    );
}