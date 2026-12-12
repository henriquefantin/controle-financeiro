import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 60 * 1000, // 1 minuto sem refazer chamadas idênticas ao alternar telas
            gcTime: 10 * 60 * 1000, // mantém cache em memória por 10 minutos
            refetchOnWindowFocus: false, // evita requisições surpresa ao voltar para a aba
            retry: 1,
        },
    },
});