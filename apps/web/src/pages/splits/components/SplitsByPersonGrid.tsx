import { UserCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { SplitPersonSummary } from '@/types/split';
import { formatCentsBRL, resolvePersonCount } from '../splitUtils';

interface SplitsByPersonGridProps {
    people: SplitPersonSummary[];
    selectedPerson: string;
    onSelectPerson: (personName: string) => void;
    isLoading: boolean;
}

export function SplitsByPersonGrid({
    people,
    selectedPerson,
    onSelectPerson,
    isLoading,
}: SplitsByPersonGridProps) {
    if (isLoading) {
        return (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                    <Card key={idx}>
                        <CardContent className="pt-5">
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="mt-3 h-4 w-full" />
                            <Skeleton className="mt-2 h-2 w-full" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    if (people.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <CardTitle className="text-base">
                            Consolidado por Pessoa (Quem me deve)
                        </CardTitle>
                    </div>
                    {selectedPerson && (
                        <button
                            type="button"
                            onClick={() => onSelectPerson('')}
                            className="text-xs font-medium text-primary hover:underline"
                        >
                            Limpar filtro de pessoa
                        </button>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {people.map((person) => {
                        const isSelected =
                            selectedPerson.toLowerCase() === person.personName.toLowerCase();
                        const reimbursableTotal =
                            person.pendingReimbursementCents +
                            person.receivedReimbursementCents;
                        const receivedPercent =
                            reimbursableTotal > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                        (person.receivedReimbursementCents / reimbursableTotal) *
                                        100,
                                    ),
                                )
                                : 0;
                        const count = resolvePersonCount(person);

                        return (
                            <button
                                key={person.personName}
                                type="button"
                                onClick={() =>
                                    onSelectPerson(isSelected ? '' : person.personName)
                                }
                                className={`rounded-lg border p-3.5 text-left transition-colors ${isSelected
                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                        : 'border-border hover:bg-muted/50'
                                    }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="truncate font-semibold">
                                        {person.personName}
                                    </span>
                                    {person.pendingReimbursementCents > 0 ? (
                                        <Badge
                                            variant="outline"
                                            className="border-amber-200 bg-amber-500/10 text-amber-700"
                                        >
                                            Pendente
                                        </Badge>
                                    ) : reimbursableTotal > 0 ? (
                                        <Badge
                                            variant="outline"
                                            className="border-emerald-200 bg-emerald-500/10 text-emerald-700"
                                        >
                                            <UserCheck className="mr-1 h-3 w-3" />
                                            Quitado
                                        </Badge>
                                    ) : (
                                        <Badge variant="outline">Informativo</Badge>
                                    )}
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                                    <div>
                                        <span className="block text-muted-foreground">
                                            A receber
                                        </span>
                                        <span className="font-semibold text-amber-600">
                                            {formatCentsBRL(person.pendingReimbursementCents)}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="block text-muted-foreground">
                                            Recebido
                                        </span>
                                        <span className="font-semibold text-emerald-600">
                                            {formatCentsBRL(person.receivedReimbursementCents)}
                                        </span>
                                    </div>
                                </div>

                                {reimbursableTotal > 0 && (
                                    <div className="mt-2.5">
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-emerald-500 transition-all"
                                                style={{ width: `${receivedPercent}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {count > 0 && (
                                    <p className="mt-2 text-[11px] text-muted-foreground">
                                        {count} {count === 1 ? 'rateio' : 'rateios'} no filtro
                                    </p>
                                )}
                            </button>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}