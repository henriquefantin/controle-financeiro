export type MemberRole = 'OWNER' | 'MEMBER';
export type InviteStatus = 'PENDING' | 'USED' | 'EXPIRED';

export interface HouseholdMember {
    id: string;
    name: string;
    email: string;
    householdRole: MemberRole | null;
    createdAt: string;
}

export interface Household {
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
    myRole: MemberRole;
    members: HouseholdMember[];
}

export interface InviteUserSummary {
    id: string;
    name: string;
    email: string;
}

export interface HouseholdInvite {
    id: string;
    householdId: string;
    code: string;
    email: string | null;
    status: InviteStatus;
    expiresAt: string;
    usedAt: string | null;
    createdAt: string;
    createdBy: InviteUserSummary;
    usedBy: InviteUserSummary | null;
}

export interface HouseholdResponse {
    household: Household;
}

export interface GetHouseholdResponse {
    household: Household | null;
}

export interface ListInvitesResponse {
    invites: HouseholdInvite[];
}

export interface InviteResponse {
    invite: HouseholdInvite;
}

export interface LeaveHouseholdResponse {
    message: string;
    householdDeleted: boolean;
}

export interface MessageResponse {
    message: string;
}

export interface CreateHouseholdPayload {
    name: string;
}

export interface UpdateHouseholdPayload {
    name: string;
}

export interface CreateInvitePayload {
    email?: string | null;
    expiresInHours?: number;
}

export interface JoinHouseholdPayload {
    code: string;
}