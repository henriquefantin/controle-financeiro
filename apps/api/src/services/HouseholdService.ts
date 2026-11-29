import { randomBytes } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    CreateHouseholdBody,
    CreateInviteBody,
    JoinHouseholdBody,
    UpdateHouseholdBody,
} from '../middlewares/householdValidation.js';

// Alfabeto sem caracteres ambíguos (0/O, 1/I/L) para facilitar digitação do código
const INVITE_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const householdSelect = {
    id: true,
    name: true,
    createdAt: true,
    updatedAt: true,
    users: {
        select: {
            id: true,
            name: true,
            email: true,
            householdRole: true,
            createdAt: true,
        },
        orderBy: [{ householdRole: 'asc' as const }, { name: 'asc' as const }],
    },
} satisfies Prisma.HouseholdSelect;

const inviteSelect = {
    id: true,
    householdId: true,
    code: true,
    email: true,
    expiresAt: true,
    usedAt: true,
    createdAt: true,
    createdBy: {
        select: {
            id: true,
            name: true,
            email: true,
        },
    },
    usedBy: {
        select: {
            id: true,
            name: true,
            email: true,
        },
    },
} as const;

type HouseholdWithUsers = Prisma.HouseholdGetPayload<{
    select: typeof householdSelect;
}>;

type InviteWithUsers = Prisma.HouseholdInviteGetPayload<{
    select: typeof inviteSelect;
}>;

function generateInviteCode(): string {
    const bytes = randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i++) {
        suffix += INVITE_CODE_ALPHABET[bytes[i] % INVITE_CODE_ALPHABET.length];
    }
    return `FAM-${suffix}`;
}

function formatHousehold(
    household: HouseholdWithUsers,
    myRole: 'OWNER' | 'MEMBER',
) {
    return {
        id: household.id,
        name: household.name,
        createdAt: household.createdAt.toISOString(),
        updatedAt: household.updatedAt.toISOString(),
        myRole,
        members: household.users.map((member) => ({
            id: member.id,
            name: member.name,
            email: member.email,
            householdRole: member.householdRole,
            createdAt: member.createdAt.toISOString(),
        })),
    };
}

function formatInvite(invite: InviteWithUsers, now = new Date()) {
    const status: 'PENDING' | 'USED' | 'EXPIRED' = invite.usedAt
        ? 'USED'
        : invite.expiresAt < now
            ? 'EXPIRED'
            : 'PENDING';

    return {
        id: invite.id,
        householdId: invite.householdId,
        code: invite.code,
        email: invite.email,
        status,
        expiresAt: invite.expiresAt.toISOString(),
        usedAt: invite.usedAt ? invite.usedAt.toISOString() : null,
        createdAt: invite.createdAt.toISOString(),
        createdBy: invite.createdBy,
        usedBy: invite.usedBy,
    };
}

async function getUserHouseholdContext(userId: string) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            householdId: true,
            householdRole: true,
        },
    });

    if (!user) {
        throw new AppError('Usuário não encontrado.', 404);
    }

    return user;
}

async function requireOwnerContext(userId: string) {
    const user = await getUserHouseholdContext(userId);

    if (!user.householdId) {
        throw new AppError('Você ainda não pertence a nenhuma família.', 404);
    }

    if (user.householdRole !== 'OWNER') {
        throw new AppError(
            'Apenas o titular (OWNER) da família pode executar esta ação.',
            403,
        );
    }

    return {
        ...user,
        householdId: user.householdId,
    };
}

/**
 * Helper reutilizável para validar e resgatar um convite dentro de uma transação Prisma.
 * Também pode ser usado no POST /auth/register quando o usuário já se cadastra com inviteCode.
 */
export async function validateInviteForUser(
    tx: Prisma.TransactionClient,
    code: string,
    userEmail: string,
) {
    const normalizedCode = code.trim().toUpperCase();
    const normalizedEmail = userEmail.trim().toLowerCase();

    const invite = await tx.householdInvite.findUnique({
        where: { code: normalizedCode },
        select: {
            id: true,
            householdId: true,
            email: true,
            expiresAt: true,
            usedAt: true,
        },
    });

    if (!invite) {
        throw new AppError('Código de convite não encontrado.', 404);
    }

    if (invite.usedAt !== null) {
        throw new AppError('Este código de convite já foi utilizado.', 400);
    }

    if (invite.expiresAt < new Date()) {
        throw new AppError('Este código de convite expirou.', 400);
    }

    if (invite.email && invite.email.toLowerCase() !== normalizedEmail) {
        throw new AppError(
            'Este convite foi emitido para outro endereço de e-mail.',
            403,
        );
    }

    return invite;
}

// ==================== OPERAÇÕES DE HOUSEHOLD ====================

export async function getHouseholdService(userId: string) {
    const user = await getUserHouseholdContext(userId);

    if (!user.householdId) {
        return null;
    }

    const household = await prisma.household.findUnique({
        where: { id: user.householdId },
        select: householdSelect,
    });

    if (!household) {
        return null;
    }

    return formatHousehold(household, user.householdRole ?? 'MEMBER');
}

export async function createHouseholdService(
    userId: string,
    body: CreateHouseholdBody,
) {
    const user = await getUserHouseholdContext(userId);

    if (user.householdId) {
        throw new AppError(
            'Você já pertence a uma família. Saia da atual antes de criar uma nova.',
            409,
        );
    }

    const household = await prisma.$transaction(async (tx) => {
        const created = await tx.household.create({
            data: {
                name: body.name,
            },
            select: { id: true },
        });

        await tx.user.update({
            where: { id: userId },
            data: {
                householdId: created.id,
                householdRole: 'OWNER',
            },
        });

        return tx.household.findUniqueOrThrow({
            where: { id: created.id },
            select: householdSelect,
        });
    });

    return formatHousehold(household, 'OWNER');
}

export async function updateHouseholdService(
    userId: string,
    body: UpdateHouseholdBody,
) {
    const owner = await requireOwnerContext(userId);

    const updated = await prisma.household.update({
        where: { id: owner.householdId },
        data: { name: body.name },
        select: householdSelect,
    });

    return formatHousehold(updated, 'OWNER');
}

export async function listMembersService(userId: string) {
    const user = await getUserHouseholdContext(userId);

    if (!user.householdId) {
        throw new AppError('Você ainda não pertence a nenhuma família.', 404);
    }

    const household = await prisma.household.findUnique({
        where: { id: user.householdId },
        select: householdSelect,
    });

    if (!household) {
        throw new AppError('Família não encontrada.', 404);
    }

    return {
        householdId: household.id,
        householdName: household.name,
        members: household.users.map((member) => ({
            id: member.id,
            name: member.name,
            email: member.email,
            householdRole: member.householdRole,
            createdAt: member.createdAt.toISOString(),
        })),
    };
}

// ==================== OPERAÇÕES DE CONVITES ====================

export async function listInvitesService(userId: string) {
    const owner = await requireOwnerContext(userId);

    const invites = await prisma.householdInvite.findMany({
        where: { householdId: owner.householdId },
        select: inviteSelect,
        orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    return invites.map((invite) => formatInvite(invite, now));
}

export async function createInviteService(
    userId: string,
    body: CreateInviteBody,
) {
    const owner = await requireOwnerContext(userId);
    const targetEmail = body.email ?? null;

    if (targetEmail) {
        const alreadyMember = await prisma.user.findFirst({
            where: {
                householdId: owner.householdId,
                email: targetEmail,
            },
            select: { id: true },
        });

        if (alreadyMember) {
            throw new AppError(
                'Este e-mail já pertence a um membro desta família.',
                400,
            );
        }
    }

    const expiresAt = new Date(
        Date.now() + body.expiresInHours * 60 * 60 * 1000,
    );

    // Garante código único com até 5 tentativas
    let code = generateInviteCode();
    for (let attempt = 0; attempt < 5; attempt++) {
        const collision = await prisma.householdInvite.findUnique({
            where: { code },
            select: { id: true },
        });
        if (!collision) break;
        code = generateInviteCode();
    }

    const invite = await prisma.householdInvite.create({
        data: {
            householdId: owner.householdId,
            createdById: owner.id,
            code,
            email: targetEmail,
            expiresAt,
        },
        select: inviteSelect,
    });

    return formatInvite(invite);
}

export async function revokeInviteService(userId: string, inviteId: string) {
    const owner = await requireOwnerContext(userId);

    const invite = await prisma.householdInvite.findFirst({
        where: {
            id: inviteId,
            householdId: owner.householdId,
        },
        select: { id: true, usedAt: true },
    });

    if (!invite) {
        throw new AppError('Convite não encontrado.', 404);
    }

    if (invite.usedAt !== null) {
        throw new AppError(
            'Não é possível revogar um convite que já foi utilizado.',
            400,
        );
    }

    await prisma.householdInvite.delete({
        where: { id: inviteId },
    });
}

export async function joinHouseholdService(
    userId: string,
    body: JoinHouseholdBody,
) {
    const user = await getUserHouseholdContext(userId);

    if (user.householdId) {
        throw new AppError(
            'Você já pertence a uma família. Saia da atual antes de aceitar outro convite.',
            409,
        );
    }

    const household = await prisma.$transaction(async (tx) => {
        const invite = await validateInviteForUser(tx, body.code, user.email);

        // Atualização condicional atômica contra corrida de resgate simultâneo
        const claimed = await tx.householdInvite.updateMany({
            where: {
                id: invite.id,
                usedAt: null,
            },
            data: {
                usedAt: new Date(),
                usedById: user.id,
            },
        });

        if (claimed.count === 0) {
            throw new AppError('Este código de convite já foi utilizado.', 400);
        }

        await tx.user.update({
            where: { id: user.id },
            data: {
                householdId: invite.householdId,
                householdRole: 'MEMBER',
            },
        });

        return tx.household.findUniqueOrThrow({
            where: { id: invite.householdId },
            select: householdSelect,
        });
    });

    return formatHousehold(household, 'MEMBER');
}

// ==================== SAÍDA, REMOÇÃO E TITULARIDADE ====================

export async function leaveHouseholdService(userId: string) {
    const user = await getUserHouseholdContext(userId);

    if (!user.householdId) {
        throw new AppError('Você não pertence a nenhuma família.', 404);
    }

    const householdId = user.householdId;

    const membersCount = await prisma.user.count({
        where: { householdId },
    });

    if (user.householdRole === 'OWNER' && membersCount > 1) {
        throw new AppError(
            'Você é o titular da família e ainda há outros membros. Transfira a titularidade antes de sair.',
            400,
        );
    }

    const householdDeleted = membersCount <= 1;

    await prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: { id: user.id },
            data: {
                householdId: null,
                householdRole: null,
            },
        });

        if (householdDeleted) {
            await tx.household.delete({
                where: { id: householdId },
            });
        }
    });

    return {
        message: householdDeleted
            ? 'Você saiu e a família foi encerrada por não possuir mais membros. Seus dados individuais foram mantidos.'
            : 'Você saiu da família com sucesso. Seus dados individuais foram mantidos.',
        householdDeleted,
    };
}

export async function removeMemberService(userId: string, memberId: string) {
    const owner = await requireOwnerContext(userId);

    if (memberId === owner.id) {
        throw new AppError(
            'Você não pode remover a si mesmo por esta rota. Utilize POST /household/leave.',
            400,
        );
    }

    const member = await prisma.user.findFirst({
        where: {
            id: memberId,
            householdId: owner.householdId,
        },
        select: { id: true },
    });

    if (!member) {
        throw new AppError('Membro não encontrado nesta família.', 404);
    }

    await prisma.user.update({
        where: { id: member.id },
        data: {
            householdId: null,
            householdRole: null,
        },
    });
}

export async function transferOwnershipService(
    userId: string,
    memberId: string,
) {
    const owner = await requireOwnerContext(userId);

    if (memberId === owner.id) {
        throw new AppError('Você já é o titular (OWNER) desta família.', 400);
    }

    const targetMember = await prisma.user.findFirst({
        where: {
            id: memberId,
            householdId: owner.householdId,
        },
        select: { id: true },
    });

    if (!targetMember) {
        throw new AppError('Membro não encontrado nesta família.', 404);
    }

    const household = await prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: { id: owner.id },
            data: { householdRole: 'MEMBER' },
        });

        await tx.user.update({
            where: { id: targetMember.id },
            data: { householdRole: 'OWNER' },
        });

        return tx.household.findUniqueOrThrow({
            where: { id: owner.householdId },
            select: householdSelect,
        });
    });

    // O usuário autenticado passou a ser MEMBER após transferir a titularidade
    return formatHousehold(household, 'MEMBER');
}
