import { useState } from 'react';
import {
    Archive,
    ArchiveRestore,
    Banknote,
    CreditCard,
    Landmark,
    Pencil,
    PiggyBank,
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    useArchiveAccount,
    useCreateAccount,
    useSettingsAccounts,
    useUpdateAccount,
} from '@/hooks/useSettings';
import {
    centsToInputString,
    formatCurrency,
    getApiErrorMessage,
    parseCurrencyToCents,
} from '@/lib/format';
import type { Account, AccountType } from '@/types/account';

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
    CHECKING: 'Conta Corrente',
    CASH: 'Dinheiro',
    CREDIT_CARD: 'Cartão de Crédito',
    SAVINGS: 'Poupança / Reserva',
};

const ACCOUNT_TYPE_OPTIONS: AccountType[] = [
    'CHECKING',
    'CREDIT_CARD',
    'CASH',
    'SAVINGS',
];

function AccountTypeIcon({ type }: { type: AccountType; }) {
    switch (type) {
        case 'CREDIT_CARD':
            return <CreditCard className="h-4 w-4 text-violet-600" />;
        case 'CASH':
            return <Banknote className="h-4 w-4 text-emerald-600" />;
        case 'SAVINGS':
            return <PiggyBank className="h-4 w-4 text-amber-600" />;
        default:
            return <Landmark className="h-4 w-4 text-blue-600" />;
    }
}

function parseSignedCurrencyToCents(raw: string): number {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    const isNegative = trimmed.startsWith('-');
    const absCents = parseCurrencyToCents(trimmed.replace(/^-/, ''));
    return isNegative ? -absCents : absCents;
}

export function AccountsTab() {
    const [typeFilter, setTypeFilter] = useState<'ALL' | AccountType>('ALL');
    const [includeArchived, setIncludeArchived] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState<Account | null>(null);
    const [name, setName] = useState('');
    const [type, setType] = useState<AccountType>('CHECKING');
    const [closingDay, setClosingDay] = useState('25');
    const [dueDay, setDueDay] = useState('5');
    const [creditLimitInput, setCreditLimitInput] = useState('');
    const [initialBalanceInput, setInitialBalanceInput] = useState('0,00');
    const [formError, setFormError] = useState<string | null>(null);

    const { data: accounts = [], isLoading } = useSettingsAccounts({
        includeArchived,
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
    });

    const createMutation = useCreateAccount();
    const updateMutation = useUpdateAccount();
    const archiveMutation = useArchiveAccount();

    const isCreditCard = type === 'CREDIT_CARD';
    const isSubmitting = createMutation.isPending || updateMutation.isPending;

    function openCreateModal() {
        setEditingAccount(null);
        setName('');
        setType('CHECKING');
        setClosingDay('25');
        setDueDay('5');
        setCreditLimitInput('');
        setInitialBalanceInput('0,00');
        setFormError(null);
        setModalOpen(true);
    }

    function openEditModal(account: Account) {
        setEditingAccount(account);
        setName(account.name);
        setType(account.type);
        setClosingDay(account.closingDay ? String(account.closingDay) : '25');
        setDueDay(account.dueDay ? String(account.dueDay) : '5');
        setCreditLimitInput(
            account.creditLimitCents !== null
                ? centsToInputString(account.creditLimitCents)
                : '',
        );
        setInitialBalanceInput(centsToInputString(account.initialBalanceCents));
        setFormError(null);
        setModalOpen(true);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setFormError(null);

        const trimmedName = name.trim();
        if (trimmedName.length < 2) {
            setFormError('O nome da conta deve ter pelo menos 2 caracteres.');
            return;
        }

        if (isCreditCard) {
            const parsedClosing = Number(closingDay);
            const parsedDue = Number(dueDay);

            if (
                !Number.isInteger(parsedClosing) ||
                parsedClosing < 1 ||
                parsedClosing > 31
            ) {
                setFormError('Informe um dia de fechamento entre 1 e 31.');
                return;
            }

            if (!Number.isInteger(parsedDue) || parsedDue < 1 || parsedDue > 31) {
                setFormError('Informe um dia de vencimento entre 1 e 31.');
                return;
            }

            const parsedLimit = creditLimitInput.trim()
                ? parseCurrencyToCents(creditLimitInput)
                : null;

            if (creditLimitInput.trim() && (!parsedLimit || parsedLimit <= 0)) {
                setFormError('Informe um limite de crédito válido ou deixe em branco.');
                return;
            }

            try {
                if (editingAccount) {
                    await updateMutation.mutateAsync({
                        id: editingAccount.id,
                        payload: {
                            name: trimmedName,
                            closingDay: parsedClosing,
                            dueDay: parsedDue,
                            creditLimitCents: parsedLimit,
                        },
                    });
                    toast.success('Cartão atualizado com sucesso.');
                } else {
                    await createMutation.mutateAsync({
                        name: trimmedName,
                        type: 'CREDIT_CARD',
                        closingDay: parsedClosing,
                        dueDay: parsedDue,
                        creditLimitCents: parsedLimit,
                    });
                    toast.success('Cartão cadastrado com sucesso.');
                }
                setModalOpen(false);
            } catch (error) {
                setFormError(getApiErrorMessage(error));
            }
            return;
        }

        const parsedBalance = parseSignedCurrencyToCents(initialBalanceInput);

        try {
            if (editingAccount) {
                await updateMutation.mutateAsync({
                    id: editingAccount.id,
                    payload: {
                        name: trimmedName,
                        initialBalanceCents: parsedBalance,
                    },
                });
                toast.success('Conta atualizada com sucesso.');
            } else {
                await createMutation.mutateAsync({
                    name: trimmedName,
                    type,
                    initialBalanceCents: parsedBalance,
                });
                toast.success('Conta cadastrada com sucesso.');
            }
            setModalOpen(false);
        } catch (error) {
            setFormError(getApiErrorMessage(error));
        }
    }

    async function handleToggleArchive(account: Account) {
        try {
            await archiveMutation.mutateAsync({
                id: account.id,
                isArchived: !account.isArchived,
            });
            toast.success(
                account.isArchived
                    ? `Conta "${account.name}" reativada.`
                    : `Conta "${account.name}" arquivada.`,
            );
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    return (
        <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle>Contas e Cartões</CardTitle>
                    <CardDescription>
                        Gerencie contas bancárias, dinheiro em espécie e cartões de crédito
                        com dia de fechamento e vencimento.
                    </CardDescription>
                </div>
                <Button onClick={openCreateModal}>
                    <Plus className="mr-2 h-4 w-4" />
                    Nova conta
                </Button>
            </CardHeader>

            <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="w-full sm:w-56">
                        <Select
                            value={typeFilter}
                            onValueChange={(value) => {
                                if (value !== null) setTypeFilter(value as 'ALL' | AccountType);
                            }}
                        >
                            <SelectTrigger className="w-full min-w-0">
                                <SelectValue>
                                    {typeFilter === 'ALL'
                                        ? 'Todos os tipos'
                                        : ACCOUNT_TYPE_LABELS[typeFilter]}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Todos os tipos</SelectItem>
                                {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                                    <SelectItem key={opt} value={opt}>
                                        {ACCOUNT_TYPE_LABELS[opt]}
                                    </SelectItem>
                                ))}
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
                    <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : accounts.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Nenhuma conta encontrada para o filtro selecionado.
                    </div>
                ) : (
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nome</TableHead>
                                    <TableHead>Tipo</TableHead>
                                    <TableHead>Configuração</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Ações</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {accounts.map((account) => (
                                    <TableRow
                                        key={account.id}
                                        className={account.isArchived ? 'opacity-60' : undefined}
                                    >
                                        <TableCell className="font-medium">
                                            <div className="flex items-center gap-2">
                                                <AccountTypeIcon type={account.type} />
                                                <span>{account.name}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>{ACCOUNT_TYPE_LABELS[account.type]}</TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {account.type === 'CREDIT_CARD' ? (
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                    <span>Fecha dia {account.closingDay}</span>
                                                    <span>•</span>
                                                    <span>Vence dia {account.dueDay}</span>
                                                    {account.creditLimitCents !== null && (
                                                        <>
                                                            <span>•</span>
                                                            <span>
                                                                Limite:{' '}
                                                                {formatCurrency(account.creditLimitCents)}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            ) : (
                                                <span>
                                                    Saldo inicial:{' '}
                                                    {formatCurrency(account.initialBalanceCents)}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={account.isArchived ? 'secondary' : 'outline'}
                                            >
                                                {account.isArchived ? 'Arquivada' : 'Ativa'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Editar"
                                                    onClick={() => openEditModal(account)}
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title={
                                                        account.isArchived ? 'Reativar' : 'Arquivar conta'
                                                    }
                                                    disabled={archiveMutation.isPending}
                                                    onClick={() => handleToggleArchive(account)}
                                                >
                                                    {account.isArchived ? (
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
                            {editingAccount ? 'Editar conta' : 'Nova conta ou cartão'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingAccount
                                ? 'O tipo da conta não pode ser alterado para preservar o histórico de faturas e lançamentos.'
                                : 'Cadastre uma conta bancária, dinheiro ou cartão de crédito.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="account-name">Nome</Label>
                            <Input
                                id="account-name"
                                placeholder="Ex.: Cartão MercadoPago, Conta Caixa"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Tipo</Label>
                            <Select
                                value={type}
                                disabled={Boolean(editingAccount)}
                                onValueChange={(value) => {
                                    if (value !== null) setType(value as AccountType);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{ACCOUNT_TYPE_LABELS[type]}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                                        <SelectItem key={opt} value={opt}>
                                            {ACCOUNT_TYPE_LABELS[opt]}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {isCreditCard ? (
                            <>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label htmlFor="closing-day">Dia de fechamento</Label>
                                        <Input
                                            id="closing-day"
                                            type="number"
                                            min={1}
                                            max={31}
                                            value={closingDay}
                                            onChange={(e) => setClosingDay(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="due-day">Dia de vencimento</Label>
                                        <Input
                                            id="due-day"
                                            type="number"
                                            min={1}
                                            max={31}
                                            value={dueDay}
                                            onChange={(e) => setDueDay(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="credit-limit">Limite (R$) — opcional</Label>
                                    <Input
                                        id="credit-limit"
                                        placeholder="Ex.: 6.000,00"
                                        value={creditLimitInput}
                                        onChange={(e) => setCreditLimitInput(e.target.value)}
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="space-y-2">
                                <Label htmlFor="initial-balance">Saldo inicial (R$)</Label>
                                <Input
                                    id="initial-balance"
                                    placeholder="0,00"
                                    value={initialBalanceInput}
                                    onChange={(e) => setInitialBalanceInput(e.target.value)}
                                />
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
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? 'Salvando...' : 'Salvar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}