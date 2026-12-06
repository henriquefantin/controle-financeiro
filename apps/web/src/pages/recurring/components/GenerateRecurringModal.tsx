import { useEffect, useState } from 'react';
import {
    CheckCircle2,
    CreditCard,
    Loader2,
    SkipForward,
    Sparkles,
} from 'lucide-react';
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
import type {
    GenerateRecurringPayload,
    GenerateRecurringResponse,
    RecurringRule,
} from '@/types/recurring';
import {
    formatCentsBRL,
    formatDateBR,
    formatMonthLabel,
    SKIPPED_REASON_LABELS,
} from '../recurringUtils';

interface GenerateRecurringModalProps {
    open: boolean;
    defaultMonth: string;
    activeRules: RecurringRule[];
    isGenerating: boolean;
    onOpenChange: (open: boolean) => void;
    onGenerate: (
        payload: GenerateRecurringPayload,
    ) => Promise<GenerateRecurringResponse>;
}

export function GenerateRecurringModal({
    open,
    defaultMonth,
    activeRules,
    isGenerating,
    onOpenChange,
    onGenerate,
}: GenerateRecurringModalProps) {
    const [month, setMonth] = useState(defaultMonth);
    const [selectSpecific, setSelectSpecific] = useState(false);
    const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>([]);
    const [result, setResult] = useState<GenerateRecurringResponse | null>(null);

    useEffect(() => {
        if (!open) return;
        setMonth(defaultMonth);
        setSelectSpecific(false);
        setSelectedRuleIds(activeRules.map((r) => r.id));
        setResult(null);
    }, [open, defaultMonth, activeRules]);

    function toggleRuleSelection(ruleId: string) {
        setSelectedRuleIds((prev) =>
            prev.includes(ruleId)
                ? prev.filter((id) => id !== ruleId)
                : [...prev, ruleId],
        );
    }

    async function handleRunGeneration() {
        if (!month) return;

        try {
            const payload: GenerateRecurringPayload = {
                month,
                ...(selectSpecific && { ruleIds: selectedRuleIds }),
            };

            const response = await onGenerate(payload);
            setResult(response);
        } catch {
            // Erro exibido pelo toast no hook
        }
    }

    const canSubmit =
        Boolean(month) &&
        activeRules.length > 0 &&
        (!selectSpecific || selectedRuleIds.length > 0);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        Gerar lançamentos recorrentes
                    </DialogTitle>
                    <DialogDescription>
                        A geração é idempotente: regras já lançadas na competência escolhida
                        são ignoradas automaticamente, sem risco de duplicação.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="gen-month">Mês de competência</Label>
                            <Input
                                id="gen-month"
                                type="month"
                                value={month}
                                onChange={(e) => {
                                    setMonth(e.target.value);
                                    setResult(null);
                                }}
                            />
                            {month && (
                                <p className="text-xs text-muted-foreground">
                                    Competência selecionada: {formatMonthLabel(month)}
                                </p>
                            )}
                        </div>

                        <div className="flex flex-col justify-center rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                            <p className="font-medium text-foreground">
                                {activeRules.length} regra(s) ativa(s) disponível(is)
                            </p>
                            <p className="mt-1">
                                Recorrências em cartão de crédito são alocadas automaticamente
                                na fatura correspondente ao dia de fechamento.
                            </p>
                        </div>
                    </div>

                    {activeRules.length > 0 && (
                        <div className="space-y-2">
                            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-input accent-primary"
                                    checked={selectSpecific}
                                    onChange={(e) => setSelectSpecific(e.target.checked)}
                                />
                                Selecionar regras específicas para gerar
                            </label>

                            {selectSpecific && (
                                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                                    {activeRules.map((rule) => {
                                        const checked = selectedRuleIds.includes(rule.id);
                                        return (
                                            <label
                                                key={rule.id}
                                                className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60"
                                            >
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        className="h-4 w-4 shrink-0 rounded border-input accent-primary"
                                                        checked={checked}
                                                        onChange={() => toggleRuleSelection(rule.id)}
                                                    />
                                                    <span className="truncate font-medium">
                                                        {rule.description}
                                                    </span>
                                                    <span className="shrink-0 text-xs text-muted-foreground">
                                                        Dia {rule.dayOfMonth} • {rule.account.name}
                                                    </span>
                                                </div>
                                                <span className="shrink-0 text-xs font-medium">
                                                    {formatCentsBRL(rule.expectedAmountCents)}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Relatório pós-execução */}
                    {result && (
                        <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="rounded-lg border bg-background p-2.5">
                                    <p className="text-xs text-muted-foreground">Avaliadas</p>
                                    <p className="text-lg font-bold">
                                        {result.summary.evaluatedCount}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                                    <p className="text-xs text-emerald-700">Criadas</p>
                                    <p className="text-lg font-bold text-emerald-700">
                                        {result.summary.createdCount}
                                    </p>
                                </div>
                                <div className="rounded-lg border bg-background p-2.5">
                                    <p className="text-xs text-muted-foreground">Ignoradas</p>
                                    <p className="text-lg font-bold">
                                        {result.summary.skippedCount}
                                    </p>
                                </div>
                            </div>

                            {result.created.length > 0 && (
                                <div className="space-y-1.5">
                                    <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Lançamentos criados ({result.created.length})
                                    </p>
                                    <div className="max-h-44 space-y-1.5 overflow-y-auto">
                                        {result.created.map((tx) => (
                                            <div
                                                key={tx.id}
                                                className="flex flex-col justify-between gap-1 rounded-lg border bg-background p-2.5 text-xs sm:flex-row sm:items-center"
                                            >
                                                <div className="space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-medium text-foreground">
                                                            {tx.description}
                                                        </span>
                                                        {tx.invoiceId && (
                                                            <Badge variant="outline" className="text-[10px]">
                                                                <CreditCard className="mr-1 h-3 w-3" />
                                                                Fatura • venc. {formatDateBR(tx.dueDate)}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-muted-foreground">
                                                        Compra: {formatDateBR(tx.transactionDate)}
                                                        {tx.notes ? ` • ${tx.notes}` : ''}
                                                    </p>
                                                </div>
                                                <span className="shrink-0 font-semibold">
                                                    {formatCentsBRL(tx.amountCents)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {result.skipped.length > 0 && (
                                <div className="space-y-1.5">
                                    <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        <SkipForward className="h-3.5 w-3.5" />
                                        Ignoradas ({result.skipped.length})
                                    </p>
                                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                                        {result.skipped.map((item) => (
                                            <div
                                                key={item.ruleId}
                                                className="flex flex-col justify-between gap-1 rounded-lg border bg-background p-2.5 text-xs sm:flex-row sm:items-center"
                                            >
                                                <div>
                                                    <span className="font-medium">
                                                        {item.description}
                                                    </span>
                                                    <p className="text-muted-foreground">
                                                        {item.message}
                                                    </p>
                                                </div>
                                                <Badge variant="secondary" className="w-fit shrink-0">
                                                    {SKIPPED_REASON_LABELS[item.reason]}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        Fechar
                    </Button>
                    <Button
                        type="button"
                        disabled={!canSubmit || isGenerating}
                        onClick={handleRunGeneration}
                    >
                        {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {result ? 'Executar novamente' : `Gerar ${month}`}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}