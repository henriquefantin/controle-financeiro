import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    createHouseholdService,
    joinHouseholdService,
    leaveHouseholdService,
    transferOwnershipService,
} from '../../src/services/HouseholdService.js';

function makeHouseholdRecord(overrides: Record<string, unknown> = {}) {
    return {
        id: 'hh-1',
        name: 'Família Henrique & Kauterine',
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        users: [
            {
                id: 'user-1',
                name: 'Henrique',
                email: 'henrique@demo.com',
                householdRole: 'OWNER',
                createdAt: new Date('2026-11-01T10:00:00.000Z'),
            },
            {
                id: 'user-2',
                name: 'Kauterine',
                email: 'kauterine@demo.com',
                householdRole: 'MEMBER',
                createdAt: new Date('2026-12-01T10:00:00.000Z'),
            },
        ],
        ...overrides,
    };
}

describe('HouseholdService — criação e entrada por convite', () => {
    it('bloqueia criação de família com 409 quando o usuário já pertence a uma', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-1',
            email: 'henrique@demo.com',
            householdId: 'hh-1',
            householdRole: 'OWNER',
        } as never);

        await expect(
            createHouseholdService('user-1', { name: 'Outra Família' }),
        ).rejects.toMatchObject({ statusCode: 409 });

        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('vincula membro com convite válido de forma atômica normalizando código e e-mail', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-2',
            email: 'Kauterine@Demo.com',
            householdId: null,
            householdRole: null,
        } as never);
        vi.mocked(prisma.householdInvite.findUnique).mockResolvedValueOnce({
            id: 'inv-1',
            householdId: 'hh-1',
            email: 'kauterine@demo.com',
            expiresAt: new Date('2099-01-01T00:00:00.000Z'),
            usedAt: null,
        } as never);
        vi.mocked(prisma.householdInvite.updateMany).mockResolvedValueOnce({
            count: 1,
        } as never);
        vi.mocked(prisma.user.update).mockResolvedValueOnce({} as never);
        vi.mocked(prisma.household.findUniqueOrThrow).mockResolvedValueOnce(
            makeHouseholdRecord() as never,
        );

        const result = await joinHouseholdService('user-2', {
            code: '  fam-abc234 ',
        });

        expect(prisma.householdInvite.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { code: 'FAM-ABC234' },
            }),
        );
        expect(prisma.householdInvite.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'inv-1', usedAt: null },
                data: expect.objectContaining({ usedById: 'user-2' }),
            }),
        );
        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'user-2' },
            data: { householdId: 'hh-1', householdRole: 'MEMBER' },
        });
        expect(result.myRole).toBe('MEMBER');
    });

    it('bloqueia resgate de convite expirado (400)', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-2',
            email: 'kauterine@demo.com',
            householdId: null,
            householdRole: null,
        } as never);
        vi.mocked(prisma.householdInvite.findUnique).mockResolvedValueOnce({
            id: 'inv-exp',
            householdId: 'hh-1',
            email: null,
            expiresAt: new Date('2020-01-01T00:00:00.000Z'),
            usedAt: null,
        } as never);

        await expect(
            joinHouseholdService('user-2', { code: 'FAM-EXP123' }),
        ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('bloqueia resgate de convite emitido para outro e-mail (403)', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-3',
            email: 'intruso@demo.com',
            householdId: null,
            householdRole: null,
        } as never);
        vi.mocked(prisma.householdInvite.findUnique).mockResolvedValueOnce({
            id: 'inv-1',
            householdId: 'hh-1',
            email: 'kauterine@demo.com',
            expiresAt: new Date('2099-01-01T00:00:00.000Z'),
            usedAt: null,
        } as never);

        await expect(
            joinHouseholdService('user-3', { code: 'FAM-ABC234' }),
        ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('protege contra resgate simultâneo (condição de corrida quando updateMany retorna count 0)', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-2',
            email: 'kauterine@demo.com',
            householdId: null,
            householdRole: null,
        } as never);
        vi.mocked(prisma.householdInvite.findUnique).mockResolvedValueOnce({
            id: 'inv-1',
            householdId: 'hh-1',
            email: null,
            expiresAt: new Date('2099-01-01T00:00:00.000Z'),
            usedAt: null,
        } as never);
        vi.mocked(prisma.householdInvite.updateMany).mockResolvedValueOnce({
            count: 0,
        } as never);

        await expect(
            joinHouseholdService('user-2', { code: 'FAM-RACE99' }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.user.update).not.toHaveBeenCalled();
    });
});

describe('HouseholdService — saída e transferência de titularidade', () => {
    it('bloqueia saída do OWNER enquanto ainda houver outros membros na família', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-1',
            email: 'henrique@demo.com',
            householdId: 'hh-1',
            householdRole: 'OWNER',
        } as never);
        vi.mocked(prisma.user.count).mockResolvedValueOnce(2);

        await expect(leaveHouseholdService('user-1')).rejects.toMatchObject({
            statusCode: 400,
        });

        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('encerra a família (householdDeleted: true) quando o último membro sai', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-1',
            email: 'henrique@demo.com',
            householdId: 'hh-1',
            householdRole: 'OWNER',
        } as never);
        vi.mocked(prisma.user.count).mockResolvedValueOnce(1);
        vi.mocked(prisma.user.update).mockResolvedValueOnce({} as never);
        vi.mocked(prisma.household.delete).mockResolvedValueOnce({} as never);

        const result = await leaveHouseholdService('user-1');

        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'user-1' },
            data: { householdId: null, householdRole: null },
        });
        expect(prisma.household.delete).toHaveBeenCalledWith({
            where: { id: 'hh-1' },
        });
        expect(result.householdDeleted).toBe(true);
    });

    it('desvincula MEMBER mantendo a família ativa (householdDeleted: false)', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-2',
            email: 'kauterine@demo.com',
            householdId: 'hh-1',
            householdRole: 'MEMBER',
        } as never);
        vi.mocked(prisma.user.count).mockResolvedValueOnce(2);
        vi.mocked(prisma.user.update).mockResolvedValueOnce({} as never);

        const result = await leaveHouseholdService('user-2');

        expect(prisma.household.delete).not.toHaveBeenCalled();
        expect(result.householdDeleted).toBe(false);
    });

    it('bloqueia transferência de titularidade quando solicitada por MEMBER (403)', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-2',
            email: 'kauterine@demo.com',
            householdId: 'hh-1',
            householdRole: 'MEMBER',
        } as never);

        await expect(
            transferOwnershipService('user-2', 'user-1'),
        ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('transfere titularidade atomicamente e retorna myRole=MEMBER para o antigo titular', async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
            id: 'user-1',
            email: 'henrique@demo.com',
            householdId: 'hh-1',
            householdRole: 'OWNER',
        } as never);
        vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
            id: 'user-2',
        } as never);
        vi.mocked(prisma.user.update)
            .mockResolvedValueOnce({} as never)
            .mockResolvedValueOnce({} as never);
        vi.mocked(prisma.household.findUniqueOrThrow).mockResolvedValueOnce(
            makeHouseholdRecord({
                users: [
                    {
                        id: 'user-2',
                        name: 'Kauterine',
                        email: 'kauterine@demo.com',
                        householdRole: 'OWNER',
                        createdAt: new Date('2026-12-01T10:00:00.000Z'),
                    },
                    {
                        id: 'user-1',
                        name: 'Henrique',
                        email: 'henrique@demo.com',
                        householdRole: 'MEMBER',
                        createdAt: new Date('2026-11-01T10:00:00.000Z'),
                    },
                ],
            }) as never,
        );

        const result = await transferOwnershipService('user-1', 'user-2');

        expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
            where: { id: 'user-1' },
            data: { householdRole: 'MEMBER' },
        });
        expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
            where: { id: 'user-2' },
            data: { householdRole: 'OWNER' },
        });
        expect(result.myRole).toBe('MEMBER');
    });
});