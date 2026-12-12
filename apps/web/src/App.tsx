import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { PeriodProvider } from '@/contexts/PeriodContext';
import { queryClient } from '@/lib/queryClient';
import { AppRoutes } from '@/routes/AppRoutes';
import { useEffect } from 'react';
import { api } from '@/lib/api';

export function App() {

  useEffect(() => {
    api.get('/health').catch(() => {
      // Ping silencioso apenas para acordar a API/banco em plano gratuito
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <PeriodProvider>
            <AppRoutes />
            <Toaster richColors position="top-right" />
          </PeriodProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;