import {
    Bell,
    CalendarClock,
    CreditCard,
    PauseCircle,
    Pencil,
    PlayCircle,
    Trash2,
    Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { RecurringRule } from '@/types/recurring';
import {
    COST_NATURE_LABELS,
    formatCentsBRL,
    formatDateBR,
} from '../recurringUtils';

interface RecurringRulesTableProps {
    rules: RecurringRule[];
    isUpdatingStatus: boolean;
    onEdit: (rule: RecurringRule) => void;
    onToggleStatus: (rule: RecurringRule) => void;
    onRequestDelete: (rule: RecurringRule) => void;
}

export function RecurringRulesTable({
    rules,
    isUpdatingStatus,
    onEdit,
    onToggleStatus,
    onRequestDelete,
}: RecurringRulesTableProps) {
    if (rules.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
                <CalendarClock className="mb-3 h-10 w-10 text-muted-foreground/60" />
                <p className="font-medium">Nenhuma regra de recorrência encontrada</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Cadastre contas fixas, contas de consumo variáveis, assinaturas ou
                    receitas recorrentes para gerar seus meses com um clique.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Descrição</TableHead>
                        <TableHead>Categoria / Conta</TableHead>
                        <TableHead>Natureza</TableHead>
                        <TableHead className="text-center">Dia</TableHead>
                        <TableHead className="text-right">Valor previsto</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rules.map((rule) => {
                        const isIncome = rule.type === 'INCOME';
                        const isCreditCard = rule.account.type === 'CREDIT_CARD';

                        return (
                            <TableRow
                                key={rule.id}
                                className={!rule.isActive ? 'opacity-60' : undefined}
                            >
                                <TableCell className="min-w-[230px]">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-medium">{rule.description}</span>
                                            {rule.isVariableAmount && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-700"
                                                >
                                                    Estimado
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                                            <span>
                                                Início: {formatDateBR(rule.startDate)}
                                                {rule.endDate
                                                    ? ` até ${formatDateBR(rule.endDate)}`
                                                    : ''}
                                            </span>

                                            {rule.cancelReminderDate && (
                                                <span className="inline-flex items-center gap-1 text-amber-700">
                                                    <Bell className="h-3 w-3" />
                                                    Cancelar em {formatDateBR(rule.cancelReminderDate)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </TableCell>

                                <TableCell className="min-w-[200px]">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-1.5 text-sm">
                                            <span
                                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                                style={{ backgroundColor: rule.category.color }}
                                            />
                                            <span className="truncate font-medium">
                                                {rule.category.name}
                                            </span>
                                            {rule.subcategory && (
                                                <span className="truncate text-muted-foreground">
                                                    › {rule.subcategory.name}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                            {isCreditCard ? (
                                                <CreditCard className="h-3.5 w-3.5 shrink-0" />
                                            ) : (
                                                <Wallet className="h-3.5 w-3.5 shrink-0" />
                                            )}
                                            <span>{rule.account.name}</span>
                                            {rule.account.isArchived && (
                                                <Badge variant="destructive" className="text-[10px]">
                                                    Arquivada
                                                </Badge>
                                            )}
                                            {rule.merchant && (
                                                <>
                                                    <span>•</span>
                                                    <span>{rule.merchant.name}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </TableCell>

                                <TableCell>
                                    {isIncome ? (
                                        <Badge
                                            variant="outline"
                                            className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                                        >
                                            Receita
                                        </Badge>
                                    ) : (
                                        <Badge variant="secondary">
                                            {COST_NATURE_LABELS[rule.costNature]}
                                        </Badge>
                                    )}
                                </TableCell>

                                <TableCell className="text-center font-medium">
                                    Dia {String(rule.dayOfMonth).padStart(2, '0')}
                                </TableCell>

                                <TableCell className="text-right font-semibold whitespace-nowrap">
                                    <span
                                        className={
                                            isIncome ? 'text-emerald-600' : 'text-foreground'
                                        }
                                    >
                                        {rule.isVariableAmount ? '~ ' : ''}
                                        {isIncome ? '+ ' : ''}
                                        {formatCentsBRL(rule.expectedAmountCents)}
                                    </span>
                                </TableCell>

                                <TableCell className="text-center">
                                    <Badge
                                        variant={rule.isActive ? 'default' : 'outline'}
                                        className={
                                            rule.isActive
                                                ? 'bg-emerald-600 hover:bg-emerald-600'
                                                : 'text-muted-foreground'
                                        }
                                    >
                                        {rule.isActive ? 'Ativa' : 'Pausada'}
                                    </Badge>
                                </TableCell>

                                <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title={
                                                rule.isActive
                                                    ? 'Pausar recorrência'
                                                    : 'Reativar recorrência'
                                            }
                                            disabled={isUpdatingStatus}
                                            onClick={() => onToggleStatus(rule)}
                                        >
                                            {rule.isActive ? (
                                                <PauseCircle className="h-4 w-4 text-amber-600" />
                                            ) : (
                                                <PlayCircle className="h-4 w-4 text-emerald-600" />
                                            )}
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Editar regra"
                                            onClick={() => onEdit(rule)}
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Excluir regra"
                                            onClick={() => onRequestDelete(rule)}
                                        >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}