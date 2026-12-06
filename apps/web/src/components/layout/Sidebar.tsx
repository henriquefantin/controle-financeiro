import {
    ArrowLeftRight,
    CreditCard,
    LayoutDashboard,
    LogOut,
    PieChart,
    Repeat,
    Settings,
    Users,
    Wallet,
    type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export interface NavItem {
    label: string;
    to: string;
    icon: LucideIcon;
    end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
    { label: 'Lançamentos', to: '/transactions', icon: ArrowLeftRight },
    { label: 'Faturas', to: '/invoices', icon: CreditCard },
    { label: 'Orçamentos', to: '/budgets', icon: PieChart },
    { label: 'Recorrências', to: '/recurring', icon: Repeat },
    { label: 'Rateios', to: '/splits', icon: Users },
    { label: 'Configurações', to: '/settings', icon: Settings },
];

interface SidebarContentProps {
    onNavigate?: () => void;
}

export function SidebarContent({ onNavigate }: SidebarContentProps) {
    const { user, logout } = useAuth();

    return (
        <div className="flex h-full flex-col bg-card">
            {/* Marca */}
            <div className="flex h-16 items-center gap-2.5 px-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Wallet className="h-5 w-5" />
                </div>
                <div className="leading-tight">
                    <p className="text-sm font-semibold tracking-tight">
                        Controle Financeiro
                    </p>
                    <p className="text-xs text-muted-foreground">Gestão pessoal</p>
                </div>
            </div>

            <Separator />

            {/* Navegação */}
            <nav className="flex-1 space-y-1 p-3" aria-label="Menu principal">
                {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={onNavigate}
                            className={({ isActive }) =>
                                cn(
                                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                    isActive
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                )
                            }
                        >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                        </NavLink>
                    );
                })}
            </nav>

            <Separator />

            {/* Rodapé do usuário */}
            <div className="p-3">
                <div className="mb-2 rounded-lg bg-muted/50 px-3 py-2">
                    <p className="truncate text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                        {user?.email}
                    </p>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-muted-foreground hover:text-destructive"
                    onClick={() => void logout()}
                >
                    <LogOut className="mr-2 h-4 w-4" />
                    Sair da conta
                </Button>
            </div>
        </div>
    );
}

export function Sidebar() {
    return (
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r">
            <SidebarContent />
        </aside>
    );
}