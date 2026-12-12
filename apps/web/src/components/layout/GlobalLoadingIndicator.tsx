import { useEffect, useState } from 'react';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

export function GlobalLoadingIndicator() {
    const isFetching = useIsFetching();
    const isMutating = useIsMutating();
    const isBusy = isFetching > 0 || isMutating > 0;

    const [showBar, setShowBar] = useState(false);
    const [showSlowNotice, setShowSlowNotice] = useState(false);

    useEffect(() => {
        if (!isBusy) {
            const resetTimer = window.setTimeout(() => {
                setShowBar(false);
                setShowSlowNotice(false);
            }, 0);
            return () => window.clearTimeout(resetTimer);
        }

        // Mutations mostram feedback imediato (0ms); leituras aguardam 150ms para evitar piscar no cache rápido
        const barDelay = isMutating > 0 ? 0 : 150;
        const barTimer = window.setTimeout(() => setShowBar(true), barDelay);

        // Se passar de 2.5s (típico do cold start do Neon/Render), explica ao usuário o que está acontecendo
        const slowTimer = window.setTimeout(
            () => setShowSlowNotice(true),
            2500,
        );

        return () => {
            window.clearTimeout(barTimer);
            window.clearTimeout(slowTimer);
        };
    }, [isBusy, isMutating]);

    if (!showBar && !showSlowNotice) {
        return null;
    }

    return (
        <>
            {/* Barra superior fixa estilo YouTube/GitHub */}
            {showBar && (
                <div
                    role="progressbar"
                    aria-label="Carregando dados"
                    className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-primary/15"
                >
                    <div className="animate-global-loading-bar h-full w-2/5 rounded-full bg-primary" />
                </div>
            )}

            {/* Aviso flutuante discreto para respostas lentas / cold start */}
            {showSlowNotice && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-background/95 px-4 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur"
                >
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
                    <span className="whitespace-nowrap">
                        {isMutating > 0
                            ? 'Salvando alteração no servidor...'
                            : 'Conectando ao servidor, aguarde um instante...'}
                    </span>
                </div>
            )}
        </>
    );
}