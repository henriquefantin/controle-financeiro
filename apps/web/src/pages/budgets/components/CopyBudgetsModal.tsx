import { useEffect, useMemo, useState } from 'react';
import { Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useCopyBudgetsMonth } from '@/hooks/useBudgets';
import {
    formatMonthYearLabel,
    getPreviousMonthYear,
    MONTH_OPTIONS,
} from '../constants';

interface CopyBudgetsModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    targetYear: number;
    targetMonth: number;
}

export function CopyBudgetsModal({
    open,
    onOpenChange,
    targetYear,
    targetMonth,
}: CopyBudgetsModalProps) {
    const copyMutation = useCopyBudgetsMonth();

    const defaultSource = useMemo(
        () => getPreviousMonthYear(targetYear, targetMonth),
        [targetYear, targetMonth],
    );

    const [sourceYear, setSourceYear] = useState(defaultSource.year);
    const [sourceMonth, setSourceMonth] = useState(defaultSource.month);
    const [overwrite, setOverwrite] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const yearOptions = useMemo(() => {
        const base = targetYear;
        return [base - 2, base - 1, base, base + 1];
    }, [targetYear]);

    useEffect(() => {
        if (!open) return;
        setSourceYear(defaultSource.year);
        setSourceMonth(defaultSource.month);
        setOverwrite(false);
        setFormError(null);
    }, [open, defaultSource]);

    const sourceMonthLabel =
        MONTH_OPTIONS.find((m) => m.value === sourceMonth)?.label ??
        String(sourceMonth);

    const isSamePeriod = sourceYear === targetYear && sourceMonth === targetMonth;

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setFormError(null);

        if (isSamePeriod) {
            setFormError('O mês de origem deve ser diferente do mês de destino.');
            return;
        }

        try {
            await copyMutation.mutateAsync({
                sourceYear,
                sourceMonth,
                targetYear,
                targetMonth,
                overwrite,
            });
            onOpenChange(false);
        } catch {
            // Toast de erro já exibido pelo hook useCopyBudgetsMonth
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!copyMutation.isPending) onOpenChange(nextOpen);
            }}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Copy className="h-5 w-5 text-primary" />
                        Copiar orçamentos para {formatMonthYearLabel(targetYear, targetMonth)}
                    </DialogTitle>
                    <DialogDescription>
                        Reaproveite os tetos configurados em um mês anterior. Categorias ou
                        subcategorias arquivadas são ignoradas automaticamente.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label>Mês de origem</Label>
                            <Select
                                value={String(sourceMonth)}
                                onValueChange={(value) => {
                                    if (value !== null) setSourceMonth(Number(value));
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Mês">
                                        {sourceMonthLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {MONTH_OPTIONS.map((item) => (
                                        <SelectItem key={item.value} value={String(item.value)}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Ano de origem</Label>
                            <Select
                                value={String(sourceYear)}
                                onValueChange={(value) => {
                                    if (value !== null) setSourceYear(Number(value));
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue placeholder="Ano">{sourceYear}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {yearOptions.map((y) => (
                                        <SelectItem key={y} value={String(y)}>
                                            {y}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm">
                        <input
                            type="checkbox"
                            checked={overwrite}
                            onChange={(e) => setOverwrite(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                        />
                        <span className="space-y-0.5">
                            <span className="block font-medium">
                                Sobrescrever tetos já existentes
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                Se desmarcado, apenas os tetos ausentes em{' '}
                                {formatMonthYearLabel(targetYear, targetMonth)} serão criados.
                            </span>
                        </span>
                    </label>

                    {formError && (
                        <p className="text-sm font-medium text-rose-600">{formError}</p>
                    )}

                    <DialogFooter className="gap-2 sm:gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={copyMutation.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={copyMutation.isPending || isSamePeriod}
                        >
                            {copyMutation.isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Copiar orçamentos
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}