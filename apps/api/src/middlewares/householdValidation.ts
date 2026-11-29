import { z } from 'zod';

const memberRoleEnum = z.enum(['OWNER', 'MEMBER']);
const inviteStatusEnum = z.enum(['PENDING', 'USED', 'EXPIRED']);

const errorResponseSchema = z.object({
    message: z.string(),
    errors: z
        .array(
            z.object({
                field: z.string(),
                message: z.string(),
            }),
        )
        .optional(),
});

const householdMemberSchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    householdRole: memberRoleEnum.nullable(),
    createdAt: z.string(),
});

const householdResponseSchema = z.object({
    id: z.string(),
    name: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
    myRole: memberRoleEnum,
    members: z.array(householdMemberSchema),
});

const inviteUserSummarySchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
});

const householdInviteResponseSchema = z.object({
    id: z.string(),
    householdId: z.string(),
    code: z.string(),
    email: z.string().nullable(),
    status: inviteStatusEnum,
    expiresAt: z.string(),
    usedAt: z.string().nullable(),
    createdAt: z.string(),
    createdBy: inviteUserSummarySchema,
    usedBy: inviteUserSummarySchema.nullable(),
});

// ==================== PARAMS & BODIES ====================

export const inviteParamsSchema = z.object({
    id: z.string().uuid('ID do convite inválido.'),
});

export const memberParamsSchema = z.object({
    memberId: z.string().uuid('ID do membro inválido.'),
});

export const createHouseholdBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome da família deve ter pelo menos 2 caracteres.')
        .max(80, 'Nome da família deve ter no máximo 80 caracteres.'),
});

export const updateHouseholdBodySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Nome da família deve ter pelo menos 2 caracteres.')
        .max(80, 'Nome da família deve ter no máximo 80 caracteres.'),
});

export const createInviteBodySchema = z.object({
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email('E-mail inválido.')
        .nullable()
        .optional(),
    expiresInHours: z
        .number()
        .int('O prazo de expiração deve ser um número inteiro de horas.')
        .min(1, 'O prazo mínimo é 1 hora.')
        .max(168, 'O prazo máximo é 168 horas (7 dias).')
        .default(48),
});

export const joinHouseholdBodySchema = z.object({
    code: z
        .string()
        .trim()
        .toUpperCase()
        .min(4, 'Código de convite inválido.')
        .max(32, 'Código de convite inválido.'),
});

// ==================== TIPOS INFERIDOS ====================

export type InviteParams = z.infer<typeof inviteParamsSchema>;
export type MemberParams = z.infer<typeof memberParamsSchema>;
export type CreateHouseholdBody = z.infer<typeof createHouseholdBodySchema>;
export type UpdateHouseholdBody = z.infer<typeof updateHouseholdBodySchema>;
export type CreateInviteBody = z.infer<typeof createInviteBodySchema>;
export type JoinHouseholdBody = z.infer<typeof joinHouseholdBodySchema>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const getHouseholdSchema = {
    tags: ['Household'],
    summary: 'Retorna os dados da família do usuário logado e seus membros (ou null se individual)',
    security: [{ bearerAuth: [] }],
    response: {
        200: z.object({
            household: householdResponseSchema.nullable(),
        }),
        401: errorResponseSchema,
    },
};

export const createHouseholdSchema = {
    tags: ['Household'],
    summary: 'Cria uma nova família e vincula o usuário autenticado como OWNER',
    security: [{ bearerAuth: [] }],
    body: createHouseholdBodySchema,
    response: {
        201: z.object({ household: householdResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const updateHouseholdSchema = {
    tags: ['Household'],
    summary: 'Atualiza o nome da família (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    body: updateHouseholdBodySchema,
    response: {
        200: z.object({ household: householdResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const listMembersSchema = {
    tags: ['Household'],
    summary: 'Lista os membros da família do usuário logado',
    security: [{ bearerAuth: [] }],
    response: {
        200: z.object({
            householdId: z.string(),
            householdName: z.string(),
            members: z.array(householdMemberSchema),
        }),
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const listInvitesSchema = {
    tags: ['Household'],
    summary: 'Lista os convites gerados para a família (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    response: {
        200: z.object({
            invites: z.array(householdInviteResponseSchema),
        }),
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const createInviteSchema = {
    tags: ['Household'],
    summary: 'Gera um código de convite temporário para entrar na família (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    body: createInviteBodySchema,
    response: {
        201: z.object({ invite: householdInviteResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const revokeInviteSchema = {
    tags: ['Household'],
    summary: 'Revoga/remove um convite pendente da família (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    params: inviteParamsSchema,
    response: {
        200: z.object({ message: z.string() }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const joinHouseholdSchema = {
    tags: ['Household'],
    summary: 'Vincula o usuário autenticado a uma família existente usando um código de convite',
    security: [{ bearerAuth: [] }],
    body: joinHouseholdBodySchema,
    response: {
        200: z.object({ household: householdResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
        409: errorResponseSchema,
    },
};

export const leaveHouseholdSchema = {
    tags: ['Household'],
    summary: 'Desvincula o usuário da família mantendo todos os seus dados financeiros individuais',
    security: [{ bearerAuth: [] }],
    response: {
        200: z.object({
            message: z.string(),
            householdDeleted: z.boolean(),
        }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const removeMemberSchema = {
    tags: ['Household'],
    summary: 'Remove um membro da família sem apagar seus dados financeiros (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    params: memberParamsSchema,
    response: {
        200: z.object({ message: z.string() }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};

export const transferOwnershipSchema = {
    tags: ['Household'],
    summary: 'Transfere o papel de OWNER da família para outro membro (apenas OWNER)',
    security: [{ bearerAuth: [] }],
    params: memberParamsSchema,
    response: {
        200: z.object({ household: householdResponseSchema }),
        400: errorResponseSchema,
        401: errorResponseSchema,
        403: errorResponseSchema,
        404: errorResponseSchema,
    },
};