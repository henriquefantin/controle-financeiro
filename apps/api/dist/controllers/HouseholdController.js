import { createHouseholdService, createInviteService, getHouseholdService, joinHouseholdService, leaveHouseholdService, listInvitesService, listMembersService, removeMemberService, revokeInviteService, transferOwnershipService, updateHouseholdService, } from '../services/HouseholdService.js';
export async function getHousehold(request, reply) {
    const household = await getHouseholdService(request.user.sub);
    return reply.status(200).send({ household });
}
export async function createHousehold(request, reply) {
    const household = await createHouseholdService(request.user.sub, request.body);
    return reply.status(201).send({ household });
}
export async function updateHousehold(request, reply) {
    const household = await updateHouseholdService(request.user.sub, request.body);
    return reply.status(200).send({ household });
}
export async function listMembers(request, reply) {
    const result = await listMembersService(request.user.sub);
    return reply.status(200).send(result);
}
export async function listInvites(request, reply) {
    const invites = await listInvitesService(request.user.sub);
    return reply.status(200).send({ invites });
}
export async function createInvite(request, reply) {
    const invite = await createInviteService(request.user.sub, request.body);
    return reply.status(201).send({ invite });
}
export async function revokeInvite(request, reply) {
    await revokeInviteService(request.user.sub, request.params.id);
    return reply.status(200).send({
        message: 'Convite revogado com sucesso.',
    });
}
export async function joinHousehold(request, reply) {
    const household = await joinHouseholdService(request.user.sub, request.body);
    return reply.status(200).send({ household });
}
export async function leaveHousehold(request, reply) {
    const result = await leaveHouseholdService(request.user.sub);
    return reply.status(200).send(result);
}
export async function removeMember(request, reply) {
    await removeMemberService(request.user.sub, request.params.memberId);
    return reply.status(200).send({
        message: 'Membro removido da família com sucesso.',
    });
}
export async function transferOwnership(request, reply) {
    const household = await transferOwnershipService(request.user.sub, request.params.memberId);
    return reply.status(200).send({ household });
}
//# sourceMappingURL=HouseholdController.js.map