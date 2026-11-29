import { z } from 'zod';

const userResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    householdId: z.string().nullable(),
    householdRole: z.enum(['OWNER', 'MEMBER']).nullable()
});

const errorResponseSchema = z.object({
    message: z.string(),
});

// Schemas de entrada (body)
export const registerBodySchema = z.object({
    name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
    email: z.string().trim().toLowerCase().email('E-mail inválido'),
    password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
    inviteCode: z.string().trim().toUpperCase().min(4).max(32).optional()
});

export const loginBodySchema = z.object({
    email: z.string().trim().toLowerCase().email('E-mail inválido'),
    password: z.string().min(1, 'Senha é obrigatória'),
});

// Tipos extraídos automaticamente para usar no Controller
export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;

// Schemas completos das rotas (validação + documentação Swagger)

export const registerSchema = {
    tags: ['Auth'],
    summary: 'Cria uma nova conta de usuário',
    body: registerBodySchema,
    response: {
        201: z.object({ user: userResponseSchema }),
        400: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const loginSchema = {
    tags: ['Auth'],
    summary: 'Autentica o usuário e retorna o Access Token JWT',
    body: loginBodySchema,
    response: {
        200: z.object({
            accessToken: z.string(),
            user: userResponseSchema,
        }),
        401: errorResponseSchema,
    },
};

export const refreshSchema = {
    tags: ['Auth'],
    summary: 'Renova o Access Token utilizando o cookie de Refresh Token',
    response: {
        200: z.object({
            accessToken: z.string(),
            user: userResponseSchema,
        }),
        401: errorResponseSchema,
    },
};

export const logoutSchema = {
    tags: ['Auth'],
    summary: 'Encerra a sessão removendo o cookie de Refresh Token',
    response: {
        200: z.object({
            message: z.string(),
        }),
    },
};

export const meSchema = {
    tags: ['Auth'],
    summary: 'Retorna os dados do usuário autenticado',
    security: [{ bearerAuth: [] }],
    response: {
        200: z.object({ user: userResponseSchema }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};