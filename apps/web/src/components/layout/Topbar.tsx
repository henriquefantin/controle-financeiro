import { useState } from 'react';
import { LogOut, Menu, Settings } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuGroup,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { MonthSelector } from './MonthSelector';
import { NAV_ITEMS, SidebarContent } from './Sidebar';

function getInitials(name: string | undefined): string {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Topbar() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const currentNav = NAV_ITEMS.find((item) =>
        item.end
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to),
    );

    const pageTitle = currentNav?.label ?? 'Controle Financeiro';

    return (
        <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:gap-3 sm:px-4 lg:px-6">
            {/* Esquerda: menu mobile + título */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                    <SheetTrigger
                        render={
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="shrink-0 lg:hidden"
                                aria-label="Abrir menu de navegação"
                            />
                        }
                    >
                        <Menu className="h-5 w-5" />
                    </SheetTrigger>
                    <SheetContent side="left" className="w-64 p-0">
                        <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
                        <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
                    </SheetContent>
                </Sheet>

                <h1 className="truncate text-sm font-semibold tracking-tight sm:text-lg">
                    {pageTitle}
                </h1>
            </div>

            {/* Direita: seletor de mês + menu do usuário */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                <MonthSelector />

                <DropdownMenu>
                    <DropdownMenuTrigger
                        render={
                            <Button
                                type="button"
                                variant="ghost"
                                className="h-9 shrink-0 gap-2 rounded-full px-1 sm:px-2"
                                aria-label="Opções da conta"
                            />
                        }
                    >
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {getInitials(user?.name)}
                        </span>
                        <span className="hidden max-w-[120px] truncate text-sm font-medium md:inline">
                            {user?.name?.split(' ')[0]}
                        </span>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuGroup>
                            <DropdownMenuLabel className="font-normal">
                                <div className="flex flex-col space-y-0.5">
                                    <p className="truncate text-sm font-medium">{user?.name}</p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {user?.email}
                                    </p>
                                </div>
                            </DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate('/settings')}>
                            <Settings className="mr-2 h-4 w-4" />
                            Configurações
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => void logout()}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Sair da conta
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}