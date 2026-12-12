import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/contexts/AuthContext';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { TransactionsPage } from '@/pages/transactions/TransactionsPage';
import { InvoicesPage } from '@/pages/invoices/InvoicesPage';
import { BudgetsPage } from '@/pages/budgets/BudgetsPage';
import { RecurringPage } from '@/pages/recurring/RecurringPage';
import { SplitsPage } from '@/pages/splits/SplitsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

function FullScreenLoader() {
    const [stage, setStage] = useState<'initial' | 'waking' | 'long'>('initial');

    useEffect(() => {
        const t1 = window.setTimeout(() => setStage('waking'), 3000);
        const t2 = window.setTimeout(() => setStage('long'), 12000);

        return () => {
            window.clearTimeout(t1);
            window.clearTimeout(t2);
        };
    }, []);

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-6">
            <div className="flex max-w-sm flex-col items-center gap-3 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm font-medium text-foreground">
                    {stage === 'initial' && 'Carregando sessão...'}
                    {stage === 'waking' && 'Conectando ao servidor...'}
                    {stage === 'long' && 'Iniciando o servidor após inatividade...'}
                </p>
                {stage !== 'initial' && (
                    <p className="text-xs text-muted-foreground">
                        {stage === 'waking'
                            ? 'A primeira requisição pode levar alguns segundos.'
                            : 'O plano gratuito hiberna quando fica sem uso. Já estamos quase prontos!'}
                    </p>
                )}
            </div>
        </div>
    );
}

function PrivateRoute() {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <FullScreenLoader />;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <Outlet />;
}

function PublicRoute() {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return <FullScreenLoader />;
    }

    if (isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}

export function AppRoutes() {
    return (
        <Routes>
            <Route element={<PublicRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route element={<PrivateRoute />}>
                <Route element={<AppLayout />}>
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/invoices" element={<InvoicesPage />} />
                    <Route path="/budgets" element={<BudgetsPage />} />
                    <Route path="/recurring" element={<RecurringPage />} />
                    <Route path="/splits" element={<SplitsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}