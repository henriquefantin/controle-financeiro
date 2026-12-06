import { api, refreshSessionRequest } from '@/lib/api';
import type {
    LoginPayload,
    LoginResponse,
    MeResponse,
    RefreshResponse,
    RegisterPayload,
    RegisterResponse,
} from '@/types/auth';

export const authService = {
    async login(payload: LoginPayload): Promise<LoginResponse> {
        const { data } = await api.post<LoginResponse>('/auth/login', payload);
        return data;
    },

    async register(payload: RegisterPayload): Promise<RegisterResponse> {
        const { data } = await api.post<RegisterResponse>('/auth/register', payload);
        return data;
    },

    async refresh(): Promise<RefreshResponse> {
        return refreshSessionRequest();
    },

    async me(): Promise<MeResponse> {
        const { data } = await api.get<MeResponse>('/auth/me');
        return data;
    },

    async logout(): Promise<void> {
        await api.post('/auth/logout');
    },
};