import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import { setAccessToken, setOnAuthFailure } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { authService } from '@/services/authService';
import type { LoginPayload, RegisterPayload, User } from '@/types/auth';

interface AuthContextValue {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (payload: LoginPayload) => Promise<void>;
    register: (payload: RegisterPayload) => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode; }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const clearSession = useCallback(() => {
        setAccessToken(null);
        setUser(null);
        queryClient.clear();
    }, []);

    // Registra o callback de sessão expirada no interceptor do Axios
    useEffect(() => {
        setOnAuthFailure(clearSession);
        return () => setOnAuthFailure(null);
    }, [clearSession]);

    // Tenta restaurar a sessão silenciosamente via cookie httpOnly refreshToken ao abrir o app
    useEffect(() => {
        let isMounted = true;

        async function bootstrapSession() {
            try {
                const refreshData = await authService.refresh();

                if (!isMounted) return;

                if (refreshData.user) {
                    setUser(refreshData.user);
                } else {
                    const { user: fetchedUser } = await authService.me();
                    if (isMounted) {
                        setUser(fetchedUser);
                    }
                }
            } catch {
                if (isMounted) {
                    setAccessToken(null);
                    setUser(null);
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        }

        bootstrapSession();

        return () => {
            isMounted = false;
        };
    }, []);

    const login = useCallback(async (payload: LoginPayload) => {
        const data = await authService.login(payload);
        setAccessToken(data.accessToken);
        setUser(data.user);
    }, []);

    const register = useCallback(async (payload: RegisterPayload) => {
        // POST /auth/register cria o usuário e retorna { user }
        await authService.register(payload);
        await login({
            email: payload.email,
            password: payload.password,
        });
    }, [login]);

    const logout = useCallback(async () => {
        try {
            await authService.logout();
        } finally {
            clearSession();
        }
    }, [clearSession]);

    const refreshUser = useCallback(async () => {
        const { user: fetchedUser } = await authService.me();
        setUser(fetchedUser);
    }, []);

    const value = useMemo<AuthContextValue>(() => ({
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
        refreshUser,
    }), [user, isLoading, login, register, logout, refreshUser]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth deve ser utilizado dentro de um AuthProvider.');
    }

    return context;
}