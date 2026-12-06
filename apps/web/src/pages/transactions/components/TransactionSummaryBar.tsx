import { ArrowDownCircle, ArrowUpCircle, Scale } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency } from '@/lib/format';
import type { TransactionsSummary } from '@/types/transaction';

interface TransactionSummaryBarProps {
    summary?: TransactionsSummary;
    totalCount?: number;
    isLoading?: boolean;
}

export function TransactionSummaryBar({
    summary,
    totalCount = 0,
    isLoading,
}: TransactionSummaryBarProps) {
    const income = summary?.totalIncomeCents ?? 0;
    const expense = summary?.totalExpenseCents ?? 0;
    const balance = summary?.balanceCents ?? 0;

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            <Card>
                <CardContent className="flex items-center justify-between p-4">
                    <div>
                        <p className="text-xs font-medium text-muted-foreground">
                            Receitas (filtro)
                        </p>
                        <p className="mt-1 text-xl font-bold text-emerald-600">
                            {isLoading ? '...' : formatCurrency(income)}
                        </p>
                    </div>
                    <ArrowUpCircle className="h-7 w-7 text-emerald-500/70" />
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex items-center justify-between p-4">
                    <div>
                        <p className="text-xs font-medium text-muted-foreground">
                            Despesas (filtro)
                        </p>
                        <p className="mt-1 text-xl font-bold text-rose-600">
                            {isLoading ? '...' : formatCurrency(expense)}
                        </p>
                    </div>
                    <ArrowDownCircle className="h-7 w-7 text-rose-500/70" />
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex items-center justify-between p-4">
                    <div>
                        <p className="text-xs font-medium text-muted-foreground">
                            Saldo ({totalCount}{' '}
                            {totalCount === 1 ? 'lançamento' : 'lançamentos'})
                        </p>
                        <p
                            className={`mt-1 text-xl font-bold ${balance >= 0 ? 'text-foreground' : 'text-rose-600'
                                }`}
                        >
                            {isLoading ? '...' : formatCurrency(balance)}
                        </p>
                    </div>
                    <Scale className="h-7 w-7 text-muted-foreground/60" />
                </CardContent>
            </Card>
        </div>
    );
}