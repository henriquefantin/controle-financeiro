import { CreditCard, HandCoins, Receipt, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/format';
import type { InvoicesTotals } from '@/types/invoice';

interface InvoiceTotalsBarProps {
    totals?: InvoicesTotals;
    invoicesCount: number;
    isLoading: boolean;
}

export function InvoiceTotalsBar({
    totals,
    invoicesCount,
    isLoading,
}: InvoiceTotalsBarProps) {
    if (isLoading) {
        return (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardContent className="space-y-2 p-4">
                            <Skeleton className="h-3.5 w-28" />
                            <Skeleton className="h-7 w-32" />
                            <Skeleton className="h-3 w-24" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    const gross = totals?.grossTotalCents ?? 0;
    const reimbursable = totals?.reimbursableTotalCents ?? 0;
    const net = totals?.netTotalCents ?? 0;
    const paid = totals?.paidAmountCents ?? 0;
    const remaining = totals?.remainingAmountCents ?? 0;

    return (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
                <CardContent className="flex items-start justify-between p-4">
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                            Total Bruto (Boleto)
                        </p>
                        <p className="text-xl font-bold tabular-nums">
                            {formatCurrency(gross)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {invoicesCount} {invoicesCount === 1 ? 'fatura' : 'faturas'} no
                            filtro
                        </p>
                    </div>
                    <div className="rounded-md bg-muted p-2 text-muted-foreground">
                        <CreditCard className="h-4 w-4" />
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex items-start justify-between p-4">
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                            Abatimentos (Terceiros)
                        </p>
                        <p className="text-xl font-bold text-sky-600 tabular-nums">
                            {reimbursable > 0
                                ? `- ${formatCurrency(reimbursable)}`
                                : formatCurrency(0)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Rateios reembolsáveis
                        </p>
                    </div>
                    <div className="rounded-md bg-sky-500/10 p-2 text-sky-600">
                        <HandCoins className="h-4 w-4" />
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex items-start justify-between p-4">
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                            Seu Custo Líquido
                        </p>
                        <p className="text-xl font-bold text-rose-600 tabular-nums">
                            {formatCurrency(net)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Bruto menos reembolsos
                        </p>
                    </div>
                    <div className="rounded-md bg-rose-500/10 p-2 text-rose-600">
                        <Receipt className="h-4 w-4" />
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex items-start justify-between p-4">
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">
                            Restante a Pagar
                        </p>
                        <p
                            className={`text-xl font-bold tabular-nums ${remaining === 0 && gross > 0
                                    ? 'text-emerald-600'
                                    : 'text-foreground'
                                }`}
                        >
                            {formatCurrency(remaining)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Pago: {formatCurrency(paid)}
                        </p>
                    </div>
                    <div className="rounded-md bg-emerald-500/10 p-2 text-emerald-600">
                        <Wallet className="h-4 w-4" />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}