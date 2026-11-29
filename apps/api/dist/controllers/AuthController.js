import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
const refreshCookieBaseOptions = {
    path: '/auth',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
};
const refreshCookieSetOptions = {
    ...refreshCookieBaseOptions,
    maxAge: 60 * 60 * 24 * 7, // 7 dias
};
export async function register(request, reply) {
    const { name, email, password } = request.body;
    const existingUser = await prisma.user.findUnique({
        where: { email },
    });
    if (existingUser) {
        return reply.status(409).send({
            message: 'Já existe uma conta cadastrada com este e-mail.',
        });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
        data: {
            name,
            email,
            passwordHash,
        },
        select: {
            id: true,
            name: true,
            email: true,
            householdId: true,
        },
    });
    return reply.status(201).send({ user });
}
export async function login(request, reply) {
    const { email, password } = request.body;
    const user = await prisma.user.findUnique({
        where: { email },
    });
    if (!user) {
        return reply.status(401).send({
            message: 'E-mail ou senha inválidos.',
        });
    }
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
        return reply.status(401).send({
            message: 'E-mail ou senha inválidos.',
        });
    }
    const payload = {
        sub: user.id,
        householdId: user.householdId ?? null,
    };
    const accessToken = request.server.jwt.sign(payload, { expiresIn: '15m' });
    const refreshToken = request.server.jwt.sign(payload, { expiresIn: '7d' });
    return reply
        .setCookie('refreshToken', refreshToken, refreshCookieSetOptions)
        .status(200)
        .send({
        accessToken,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            householdId: user.householdId ?? null,
        },
    });
}
export async function refresh(request, reply) {
    const refreshToken = request.cookies.refreshToken;
    if (!refreshToken) {
        return reply.status(401).send({
            message: 'Refresh token ausente.',
        });
    }
    let decoded;
    try {
        decoded = request.server.jwt.verify(refreshToken);
    }
    catch {
        return reply
            .clearCookie('refreshToken', refreshCookieBaseOptions)
            .status(401)
            .send({
            message: 'Refresh token inválido ou expirado.',
        });
    }
    const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
            id: true,
            name: true,
            email: true,
            householdId: true,
        },
    });
    if (!user) {
        return reply
            .clearCookie('refreshToken', refreshCookieBaseOptions)
            .status(401)
            .send({
            message: 'Usuário não encontrado.',
        });
    }
    const payload = {
        sub: user.id,
        householdId: user.householdId ?? null,
    };
    // Rotação de tokens: emite novo Access Token e renova o cookie de Refresh Token
    const newAccessToken = request.server.jwt.sign(payload, { expiresIn: '15m' });
    const newRefreshToken = request.server.jwt.sign(payload, { expiresIn: '7d' });
    return reply
        .setCookie('refreshToken', newRefreshToken, refreshCookieSetOptions)
        .status(200)
        .send({
        accessToken: newAccessToken,
        user,
    });
}
export async function logout(_request, reply) {
    return reply
        .clearCookie('refreshToken', refreshCookieBaseOptions)
        .status(200)
        .send({
        message: 'Logout realizado com sucesso.',
    });
}
export async function me(request, reply) {
    const user = await prisma.user.findUnique({
        where: { id: request.user.sub },
        select: {
            id: true,
            name: true,
            email: true,
            householdId: true,
        },
    });
    if (!user) {
        return reply.status(404).send({
            message: 'Usuário não encontrado.',
        });
    }
    return reply.status(200).send({ user });
}
//# sourceMappingURL=AuthController.js.map