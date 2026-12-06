import { AlertTriangle, BellRing, PauseCircle, Pencil } from 'lucide-react';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { RecurringAlertItem, RecurringRule } from '@/types/recurring';
import {
    formatCentsBRL,
    formatDateBR,
    URGENCY_LABELS,
} from '../recurringUtils';

interface RecurringAlertsBannerProps {
    alerts: RecurringAlertItem[];
    daysAhead: number;
    isLoading: boolean;
    isTogglingStatus: boolean;
    onChangeDaysAhead: (days: number) => void;
    onEditRule: (rule: RecurringRule) => void;
    onPauseRule: (rule: RecurringRule) => void;
}

const DAYS_AHEAD_OPTIONS = [
    { value: '15', label: 'Próximos 15 dias' },
    { value: '30', label: 'Próximos 30 dias' },
    { value: '60', label: 'Próximos 60 dias' },
    { value: '90', label: 'Próximos 90 dias' },
];

function getDaysText(daysUntilReminder: number): string {
    if (daysUntilReminder < 0) {
        const abs = Math.abs(daysUntilReminder);
        return `Atrasado há ${abs} dia${abs === 1 ? '' : 's'}`;
    }
    if (daysUntilReminder === 0) {
        return 'Lembrete para hoje';
    }
    return `Em ${daysUntilReminder} dia${daysUntilReminder === 1 ? '' : 's'}`;
}

export function RecurringAlertsBanner({
    alerts,
    daysAhead,
    isLoading,
    isTogglingStatus,
    onChangeDaysAhead,
    onEditRule,
    onPauseRule,
}: RecurringAlertsBannerProps) {
    const selectedDaysLabel =
        DAYS_AHEAD_OPTIONS.find((opt) => opt.value === String(daysAhead))?.label ??
        `Próximos ${daysAhead} dias`;

    if (isLoading) {
        return <Skeleton className="h-24 w-full rounded-xl" />;
    }

    return (
        <Card
            className={
                alerts.length > 0
                    ? 'border-amber-500/40 bg-amber-500/5'
                    : 'border-dashed'
            }
        >
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                    {alerts.length > 0 ? (
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    ) : (
                        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                    )}
                    <div>
                        <CardTitle className="text-base">
                            Lembretes de cancelamento
                            {alerts.length > 0 && (
                                <Badge
                                    variant="secondary"
                                    className="ml-2 bg-amber-500/15 text-amber-700"
                                >
                                    {alerts.length}
                                </Badge>
                            )}
                        </CardTitle>
                        <CardDescription>
                            {alerts.length > 0
                                ? 'Assinaturas e recorrências ativas com data de revisão ou cancelamento próxima.'
                                : 'Nenhum lembrete de cancelamento previsto neste período.'}
                        </CardDescription>
                    </div>
                </div>

                <div className="w-full sm:w-48">
                    <Select
                        value={String(daysAhead)}
                        onValueChange={(value) => {
                            if (value) onChangeDaysAhead(Number(value));
                        }}
                    >
                        <SelectTrigger className="w-full min-w-0">
                            <SelectValue placeholder="Janela de alerta">
                                {selectedDaysLabel}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {DAYS_AHEAD_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </CardHeader>

            {alerts.length > 0 && (
                <CardContent className="space-y-2.5 pt-0">
                    {alerts.map((alert) => {
                        const urgencyStyle =
                            alert.urgency === 'OVERDUE'
                                ? 'bg-destructive/15 text-destructive border-destructive/30'
                                : alert.urgency === 'TODAY'
                                    ? 'bg-amber-500/20 text-amber-800 border-amber-500/40'
                                    : 'bg-blue-500/15 text-blue-700 border-blue-500/30';

                        return (
                            <div
                                key={alert.rule.id}
                                className="flex flex-col gap-3 rounded-lg border bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="truncate font-medium">
                                            {alert.rule.description}
                                        </span>
                                        <Badge variant="outline" className={urgencyStyle}>
                                            {URGENCY_LABELS[alert.urgency]} •{' '}
                                            {getDaysText(alert.daysUntilReminder)}
                                        </Badge>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                        <span>
                                            Cancelar/revisar até:{' '}
                                            <strong className="text-foreground">
                                                {formatDateBR(alert.cancelReminderDate)}
                                            </strong>
                                        </span>
                                        <span>•</span>
                                        <span>
                                            {alert.rule.account.name} (dia {alert.rule.dayOfMonth})
                                        </span>
                                        <span>•</span>
                                        <span className="font-medium text-foreground">
                                            {formatCentsBRL(alert.rule.expectedAmountCents)}/mês
                                        </span>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onEditRule(alert.rule)}
                                    >
                                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                        Editar
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        disabled={isTogglingStatus}
                                        onClick={() => onPauseRule(alert.rule)}
                                    >
                                        <PauseCircle className="mr-1.5 h-3.5 w-3.5" />
                                        Pausar
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </CardContent>
            )}
        </Card>
    );
}