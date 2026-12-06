import { CheckCircle2, Clock, HandCoins, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { SplitsSummary } from '@/types/split';
import { formatCentsBRL, resolveSummaryTotals } from '../splitUtils';

interface SplitsSummaryCardsProps {
    summary?: SplitsSummary;
    isLoading: boolean;
}

export function SplitsSummaryCards({
    summary,
    isLoading,
}: SplitsSummaryCardsProps) {
    if (isLoading) {
        return (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                    <Card key={index}>
                        <CardHeader className="pb-2">
                            <Skeleton className="h-4 w-28" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-7 w-32" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    const totals = resolveSummaryTotals(summary);

    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        A Receber (Pendente)
                    </CardTitle>
                    <Clock className="h-4 w-4 text-amber-600" />
                </CardHeader>
                <CardContent>
                    <p className="text-2xl font-bold text-amber-600">
                        {formatCentsBRL(totals.pending)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Reembolsos em aberto de terceiros
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        Já Recebido
                    </CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </CardHeader>
                <CardContent>
                    <p className="text-2xl font-bold text-emerald-600">
                        {formatCentsBRL(totals.received)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Reembolsos quitados no filtro atual
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        Total Reembolsável
                    </CardTitle>
                    <HandCoins className="h-4 w-4 text-sky-600" />
                </CardHeader>
                <CardContent>
                    <p className="text-2xl font-bold text-sky-600">
                        {formatCentsBRL(totals.reimbursable)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Abatido do seu custo líquido real
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                        Rateio Não Reembolsável
                    </CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <p className="text-2xl font-bold">
                        {formatCentsBRL(totals.nonReimbursable)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Informativo (não abate fatura/orçamento)
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}