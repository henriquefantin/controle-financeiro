import { api } from '@/lib/api';
import type {
    CreateHouseholdPayload,
    CreateInvitePayload,
    GetHouseholdResponse,
    HouseholdResponse,
    InviteResponse,
    JoinHouseholdPayload,
    LeaveHouseholdResponse,
    ListInvitesResponse,
    MessageResponse,
    UpdateHouseholdPayload,
} from '@/types/household';

export async function getHousehold() {
    const { data } = await api.get<GetHouseholdResponse>('/household');
    return data.household;
}

export async function createHousehold(payload: CreateHouseholdPayload) {
    const { data } = await api.post<HouseholdResponse>('/household', payload);
    return data.household;
}

export async function updateHousehold(payload: UpdateHouseholdPayload) {
    const { data } = await api.patch<HouseholdResponse>('/household', payload);
    return data.household;
}

export async function listHouseholdInvites() {
    const { data } = await api.get<ListInvitesResponse>('/household/invites');
    return data.invites;
}

export async function createHouseholdInvite(payload: CreateInvitePayload) {
    const { data } = await api.post<InviteResponse>('/household/invites', payload);
    return data.invite;
}

export async function revokeHouseholdInvite(inviteId: string) {
    const { data } = await api.delete<MessageResponse>(
        `/household/invites/${inviteId}`,
    );
    return data;
}

export async function joinHousehold(payload: JoinHouseholdPayload) {
    const { data } = await api.post<HouseholdResponse>('/household/join', payload);
    return data.household;
}

export async function leaveHousehold() {
    const { data } = await api.post<LeaveHouseholdResponse>('/household/leave');
    return data;
}

export async function removeHouseholdMember(memberId: string) {
    const { data } = await api.delete<MessageResponse>(
        `/household/members/${memberId}`,
    );
    return data;
}

export async function transferHouseholdOwnership(memberId: string) {
    const { data } = await api.patch<HouseholdResponse>(
        `/household/members/${memberId}/transfer-ownership`,
    );
    return data.household;
}