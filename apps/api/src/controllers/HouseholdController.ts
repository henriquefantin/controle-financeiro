import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    CreateHouseholdBody,
    CreateInviteBody,
    InviteParams,
    JoinHouseholdBody,
    MemberParams,
    UpdateHouseholdBody,
} from '../middlewares/householdValidation.js';
import {
    createHouseholdService,
    createInviteService,
    getHouseholdService,
    joinHouseholdService,
    leaveHouseholdService,
    listInvitesService,
    listMembersService,
    removeMemberService,
    revokeInviteService,
    transferOwnershipService,
    updateHouseholdService,
} from '../services/HouseholdService.js';

export async function getHousehold(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const household = await getHouseholdService(request.user.sub);
    return reply.status(200).send({ household });
}

export async function createHousehold(
    request: FastifyRequest<{ Body: CreateHouseholdBody; }>,
    reply: FastifyReply,
) {
    const household = await createHouseholdService(
        request.user.sub,
        request.body,
    );
    return reply.status(201).send({ household });
}

export async function updateHousehold(
    request: FastifyRequest<{ Body: UpdateHouseholdBody; }>,
    reply: FastifyReply,
) {
    const household = await updateHouseholdService(
        request.user.sub,
        request.body,
    );
    return reply.status(200).send({ household });
}

export async function listMembers(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const result = await listMembersService(request.user.sub);
    return reply.status(200).send(result);
}

export async function listInvites(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const invites = await listInvitesService(request.user.sub);
    return reply.status(200).send({ invites });
}

export async function createInvite(
    request: FastifyRequest<{ Body: CreateInviteBody; }>,
    reply: FastifyReply,
) {
    const invite = await createInviteService(request.user.sub, request.body);
    return reply.status(201).send({ invite });
}

export async function revokeInvite(
    request: FastifyRequest<{ Params: InviteParams; }>,
    reply: FastifyReply,
) {
    await revokeInviteService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Convite revogado com sucesso.',
    });
}

export async function joinHousehold(
    request: FastifyRequest<{ Body: JoinHouseholdBody; }>,
    reply: FastifyReply,
) {
    const household = await joinHouseholdService(request.user.sub, request.body);
    return reply.status(200).send({ household });
}

export async function leaveHousehold(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const result = await leaveHouseholdService(request.user.sub);
    return reply.status(200).send(result);
}

export async function removeMember(
    request: FastifyRequest<{ Params: MemberParams; }>,
    reply: FastifyReply,
) {
    await removeMemberService(request.user.sub, request.params.memberId);
    return reply.status(200).send({
        message: 'Membro removido da família com sucesso.',
    });
}

export async function transferOwnership(
    request: FastifyRequest<{ Params: MemberParams; }>,
    reply: FastifyReply,
) {
    const household = await transferOwnershipService(
        request.user.sub,
        request.params.memberId,
    );
    return reply.status(200).send({ household });
}