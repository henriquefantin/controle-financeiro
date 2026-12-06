import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorResponse, RefreshResponse } from '@/types/auth';

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3333';

export const api = axios.create({
    baseURL,
    withCredentials: true,
});

// Accessa o token mantido apenas em memória (mais seguro que localStorage contra XSS)
let accessToken: string | null = null;
let onAuthFailureCallback: (() => void) | null = null;
let refreshPromise: Promise<RefreshResponse> | null = null;

export function getAccessToken(): string | null {
    return accessToken;
}

export function setAccessToken(token: string | null): void {
    accessToken = token;
}

export function setOnAuthFailure(callback: (() => void) | null): void {
    onAuthFailureCallback = callback;
}

/*
Executa POST /auth/refresh garantindo apenas uma requisição por vez.
Reutilizado tanto no boot do AuthContext quanto no interceptor de 401.
*/
export async function refreshSessionRequest(): Promise<RefreshResponse> {
    if (!refreshPromise) {
        refreshPromise = axios
            .post<RefreshResponse>(`${baseURL}/auth/refresh`, undefined, {
                withCredentials: true,
            })
            .then(({ data }) => {
                setAccessToken(data.accessToken);
                return data;
            })
            .catch((error) => {
                setAccessToken(null);
                throw error;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const AUTH_SKIP_REFRESH_PATHS = [
    '/auth/login',
    '/auth/register',
    '/auth/refresh',
    '/auth/logout',
];

// Injeta o Bearer Token em todas as requisições autenticadas
api.interceptors.request.use((config) => {
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
});

// Intercepta 401 por token expirado, renova silenciosamente e repete a chamada original
api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as RetryableRequestConfig | undefined;

        if (!originalRequest || error.response?.status !== 401) {
            return Promise.reject(error);
        }

        const requestUrl = originalRequest.url ?? '';
        const shouldSkipRefresh = AUTH_SKIP_REFRESH_PATHS.some((path) =>
            requestUrl.includes(path),
        );

        if (shouldSkipRefresh || originalRequest._retry) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
            const { accessToken: newToken } = await refreshSessionRequest();
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
        } catch (refreshError) {
            setAccessToken(null);
            onAuthFailureCallback?.();
            return Promise.reject(refreshError);
        }
    },
);

// Retorna a mensagem de erro da API
export function getApiErrorMessage(
    error: unknown,
    fallback = 'Ocorreu um erro inesperado. Tente novamente.',
): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const data = error.response?.data;

        if (data?.errors && data.errors.length > 0) {
            return data.errors[0].message;
        }

        if (data?.message) {
            return data.message;
        }

        if (!error.response) {
            return 'Não foi possível conectar ao servidor. Verifique se a API está em execução.';
        }
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return fallback;
}