export interface User {
    id: string;
    name: string;
    email: string;
    householdId: string | null;
}

export interface LoginPayload {
    email: string;
    password: string;
}

export interface RegisterPayload {
    name: string;
    email: string;
    password: string;
}

export interface LoginResponse {
    accessToken: string;
    user: User;
}

export interface RefreshResponse {
    accessToken: string;
    user?: User;
}

export interface MeResponse {
    user: User;
}

export interface RegisterResponse {
    user: User;
}

export interface ApiErrorResponse {
    message?: string;
    errors?: Array<{
        field: string;
        message: string;
    }>;
}