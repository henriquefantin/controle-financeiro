import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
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
import { useUpdateSplitStatus } from '@/hooks/useSplits';
import type { SplitItem } from '@/types/split';
import { formatCentsBRL, getTodayDateOnly } from '../splitUtils';

interface ReceiveSplitModalProps {
    split: SplitItem | null;
    onClose: () => void;
}

export function ReceiveSplitModal({ split, onClose }: ReceiveSplitModalProps) {
    const [receivedAt, setReceivedAt] = useState(getTodayDateOnly());
    const statusMutation = useUpdateSplitStatus();

    useEffect(() => {
        if (split) {
            setReceivedAt(getTodayDateOnly());
        }
    }, [split]);

    async function handleConfirm(e: React.FormEvent) {
        e.preventDefault();
        if (!split) return;

        try {
            await statusMutation.mutateAsync({
                id: split.id,
                payload: {
                    reimbursementStatus: 'RECEIVED',
                    ...(receivedAt ? { receivedAt } : {}),
                },
            });
            onClose();
        } catch {
            // Toast já exibido pelo hook
        }
    }

    return (
        <Dialog
            open={Boolean(split)}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        Confirmar recebimento de reembolso
                    </DialogTitle>
                    <DialogDescription>
                        {split && (
                            <>
                                Registrar o pagamento de{' '}
                                <strong className="text-foreground">
                                    {formatCentsBRL(split.amountCents)}
                                </strong>{' '}
                                feito por{' '}
                                <strong className="text-foreground">{split.personName}</strong>{' '}
                                referente a{' '}
                                <strong className="text-foreground">
                                    "{split.transaction.description}"
                                </strong>
                                .
                            </>
                        )}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleConfirm} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="receive-date">Data do recebimento</Label>
                        <Input
                            id="receive-date"
                            type="date"
                            value={receivedAt}
                            onChange={(e) => setReceivedAt(e.target.value)}
                            required
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={statusMutation.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            className="bg-emerald-600 hover:bg-emerald-700"
                            disabled={statusMutation.isPending}
                        >
                            {statusMutation.isPending
                                ? 'Confirmando...'
                                : 'Confirmar recebimento'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}