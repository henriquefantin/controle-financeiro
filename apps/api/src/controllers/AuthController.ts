import bcrypt from 'bcryptjs';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import type { LoginBody, RegisterBody } from '../middlewares/authValidation.js';
import { validateInviteForUser } from "../services/HouseholdService.js";
import { AppError } from "../errors/AppError.js";

const isProd = env.NODE_ENV === 'production';

const refreshCookieBaseOptions = {
    path: '/auth',
    httpOnly: true,
    sameSite: isProd ? ('none' as const) : ('lax' as const),
    secure: isProd,
};

const refreshCookieSetOptions = {
    ...refreshCookieBaseOptions,
    maxAge: 60 * 60 * 24 * 7, // 7 dias
};

export async function register(
    request: FastifyRequest<{ Body: RegisterBody; }>,
    reply: FastifyReply,
) {
    const { name, email, password, inviteCode } = request.body;

    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    if (existingUser) {
        return reply.status(409).send({
            message: 'Já existe uma conta cadastrada com este e-mail.',
        });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.$transaction(async (tx) => {
        if (!inviteCode) {
            return tx.user.create({
                data: { name, email, passwordHash },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    householdId: true,
                    householdRole: true,
                },
            });
        }

        const invite = await validateInviteForUser(tx, inviteCode, email);

        const createdUser = await tx.user.create({
            data: {
                name,
                email,
                passwordHash,
                householdId: invite.householdId,
                householdRole: 'MEMBER',
            },
            select: {
                id: true,
                name: true,
                email: true,
                householdId: true,
                householdRole: true,
            },
        });

        const claimed = await tx.householdInvite.updateMany({
            where: { id: invite.id, usedAt: null },
            data: { usedAt: new Date(), usedById: createdUser.id },
        });

        if (claimed.count === 0) {
            throw new AppError('Este código de convite já foi utilizado.', 400);
        }

        return createdUser;
    });

    return reply.status(201).send({ user });
}

export async function login(
    request: FastifyRequest<{ Body: LoginBody; }>,
    reply: FastifyReply,
) {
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
                householdRole: user.householdRole ?? null,
            },
        });
}

export async function refresh(request: FastifyRequest, reply: FastifyReply) {
    const refreshToken = request.cookies.refreshToken;

    if (!refreshToken) {
        return reply.status(401).send({
            message: 'Refresh token ausente.',
        });
    }

    let decoded: { sub: string; householdId: string | null; };

    try {
        decoded = request.server.jwt.verify<{
            sub: string;
            householdId: string | null;
        }>(refreshToken);
    } catch {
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
            householdRole: true,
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

export async function logout(_request: FastifyRequest, reply: FastifyReply) {
    return reply
        .clearCookie('refreshToken', refreshCookieBaseOptions)
        .status(200)
        .send({
            message: 'Logout realizado com sucesso.',
        });
}

export async function me(request: FastifyRequest, reply: FastifyReply) {
    const user = await prisma.user.findUnique({
        where: { id: request.user.sub },
        select: {
            id: true,
            name: true,
            email: true,
            householdId: true,
            householdRole: true,
        },
    });

    if (!user) {
        return reply.status(404).send({
            message: 'Usuário não encontrado.',
        });
    }

    return reply.status(200).send({ user });
}