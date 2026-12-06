import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    createInstallmentGroupSplitsService,
    createSplitService,
    listSplitsService,
    updateSplitService,
    updateSplitStatusService,
} from '../../src/services/SplitService.js';

function makeSplitRecord(overrides: Record<string, unknown> = {}) {
    return {
        id: 'sp-1',
        transactionId: 'tx-1',
        personName: 'Edson',
        amountCents: 5000,
        isReimbursable: true,
        reimbursementStatus: 'PENDING',
        receivedAt: null,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        transaction: {
            id: 'tx-1',
            description: 'Compra Compartilhada',
            type: 'EXPENSE',
            amountCents: 10000,
            installmentNumber: 1,
            totalInstallments: 2,
            installmentGroupId: 'grp-1',
            transactionDate: new Date('2026-12-01T00:00:00.000Z'),
            dueDate: new Date('2027-01-01T00:00:00.000Z'),
            status: 'PENDING',
            account: { id: 'acc-card', name: 'Cartão Nubank', type: 'CREDIT_CARD' },
            invoice: {
                id: 'inv-1',
                referenceYear: 2027,
                referenceMonth: 1,
                dueDate: new Date('2027-01-01T00:00:00.000Z'),
                status: 'OPEN',
            },
        },
        ...overrides,
    };
}

describe('SplitService — criação e validações de integridade', () => {
    it('bloqueia criação de rateio cuja soma ultrapassa o valor da despesa', async () => {
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
            id: 'tx-1',
            type: 'EXPENSE',
            status: 'PENDING',
            amountCents: 10000,
            splits: [{ amountCents: 7000 }],
        } as never);

        await expect(
            createSplitService('user-1', {
                transactionId: 'tx-1',
                personName: 'Edson',
                amountCents: 3001,
                isReimbursable: true,
                reimbursementStatus: 'PENDING',
            }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.transactionSplit.create).not.toHaveBeenCalled();
    });

    it('bloqueia criação de rateio em lançamento do tipo INCOME', async () => {
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
            id: 'tx-inc',
            type: 'INCOME',
            status: 'PAID',
            amountCents: 50000,
            splits: [],
        } as never);

        await expect(
            createSplitService('user-1', {
                transactionId: 'tx-inc',
                personName: 'Edson',
                amountCents: 5000,
                isReimbursable: true,
                reimbursementStatus: 'PENDING',
            }),
        ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('força reimbursementStatus=PENDING e receivedAt=null quando isReimbursable=false', async () => {
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
            id: 'tx-1',
            type: 'EXPENSE',
            status: 'PENDING',
            amountCents: 10000,
            splits: [],
        } as never);
        vi.mocked(prisma.transactionSplit.create).mockResolvedValueOnce(
            makeSplitRecord({
                isReimbursable: false,
                reimbursementStatus: 'PENDING',
                receivedAt: null,
            }) as never,
        );

        await createSplitService('user-1', {
            transactionId: 'tx-1',
            personName: 'Edson',
            amountCents: 5000,
            isReimbursable: false,
            reimbursementStatus: 'RECEIVED',
            receivedAt: '2026-12-05',
        });

        expect(prisma.transactionSplit.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    isReimbursable: false,
                    reimbursementStatus: 'PENDING',
                    receivedAt: null,
                }),
            }),
        );
    });
});

describe('SplitService — replicação em parcelamentos e status', () => {
    it('aplica rateio PERCENTAGE em lote nas parcelas pendentes calculando centavos exatos', async () => {
        vi.mocked(prisma.installmentGroup.findFirst).mockResolvedValueOnce({
            id: 'grp-1',
            transactions: [
                {
                    id: 'tx-2',
                    amountCents: 3333,
                    installmentNumber: 2,
                    totalInstallments: 3,
                    splits: [],
                },
                {
                    id: 'tx-3',
                    amountCents: 3333,
                    installmentNumber: 3,
                    totalInstallments: 3,
                    splits: [],
                },
            ],
        } as never);
        vi.mocked(prisma.transactionSplit.createMany).mockResolvedValueOnce({
            count: 2,
        } as never);
        vi.mocked(prisma.transactionSplit.findMany).mockResolvedValueOnce([
            makeSplitRecord({ id: 'sp-2', transactionId: 'tx-2', amountCents: 1667 }),
            makeSplitRecord({ id: 'sp-3', transactionId: 'tx-3', amountCents: 1667 }),
        ] as never);

        const result = await createInstallmentGroupSplitsService(
            'user-1',
            'grp-1',
            {
                personName: 'Edson',
                mode: 'PERCENTAGE',
                percentage: 50,
                scope: 'pending',
                isReimbursable: true,
            },
        );

        expect(prisma.transactionSplit.createMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    transactionId: 'tx-2',
                    amountCents: 1667, // Math.round(3333 * 50 / 100)
                    reimbursementStatus: 'PENDING',
                }),
                expect.objectContaining({
                    transactionId: 'tx-3',
                    amountCents: 1667,
                    reimbursementStatus: 'PENDING',
                }),
            ],
        });
        expect(result.createdCount).toBe(2);
        expect(result.totalSplitAmountCents).toBe(3334);
    });

    it('aborta replicação em lote sem gravar nada se alguma parcela não tiver saldo disponível', async () => {
        vi.mocked(prisma.installmentGroup.findFirst).mockResolvedValueOnce({
            id: 'grp-1',
            transactions: [
                {
                    id: 'tx-1',
                    amountCents: 3334,
                    installmentNumber: 1,
                    totalInstallments: 2,
                    splits: [],
                },
                {
                    id: 'tx-2',
                    amountCents: 3333,
                    installmentNumber: 2,
                    totalInstallments: 2,
                    splits: [{ amountCents: 1000 }],
                },
            ],
        } as never);

        await expect(
            createInstallmentGroupSplitsService('user-1', 'grp-1', {
                personName: 'Edson',
                mode: 'FULL',
                scope: 'pending',
                isReimbursable: true,
            }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.transactionSplit.createMany).not.toHaveBeenCalled();
    });

    it('bloqueia marcar como RECEIVED um rateio não reembolsável', async () => {
        vi.mocked(prisma.transactionSplit.findFirst).mockResolvedValueOnce({
            id: 'sp-1',
            isReimbursable: false,
            receivedAt: null,
        } as never);

        await expect(
            updateSplitStatusService('user-1', 'sp-1', {
                reimbursementStatus: 'RECEIVED',
            }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.transactionSplit.update).not.toHaveBeenCalled();
    });

    it('reseta reimbursementStatus e receivedAt ao desmarcar isReimbursable na edição', async () => {
        vi.mocked(prisma.transactionSplit.findFirst).mockResolvedValueOnce({
            id: 'sp-1',
            transaction: {
                id: 'tx-1',
                status: 'PENDING',
                amountCents: 10000,
                splits: [{ id: 'sp-1', amountCents: 5000 }],
            },
        } as never);
        vi.mocked(prisma.transactionSplit.update).mockResolvedValueOnce(
            makeSplitRecord({
                isReimbursable: false,
                reimbursementStatus: 'PENDING',
                receivedAt: null,
            }) as never,
        );

        await updateSplitService('user-1', 'sp-1', {
            isReimbursable: false,
        });

        expect(prisma.transactionSplit.update).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    isReimbursable: false,
                    reimbursementStatus: 'PENDING',
                    receivedAt: null,
                }),
            }),
        );
    });

    it('consolida summary e agrupa byPerson normalizando maiúsculas/espaços', async () => {
        vi.mocked(prisma.transactionSplit.findMany)
            .mockResolvedValueOnce([] as never)
            .mockResolvedValueOnce([
                {
                    personName: 'Edson',
                    amountCents: 20000,
                    isReimbursable: true,
                    reimbursementStatus: 'PENDING',
                },
                {
                    personName: ' edson ',
                    amountCents: 10000,
                    isReimbursable: true,
                    reimbursementStatus: 'RECEIVED',
                },
                {
                    personName: 'Maria',
                    amountCents: 5000,
                    isReimbursable: false,
                    reimbursementStatus: 'PENDING',
                },
            ] as never);
        vi.mocked(prisma.transactionSplit.count).mockResolvedValueOnce(0);

        const result = await listSplitsService('user-1', {
            page: 1,
            pageSize: 20,
        });

        expect(result.summary).toEqual({
            totalAmountCents: 35000,
            totalReimbursableCents: 30000,
            pendingReimbursementCents: 20000,
            receivedReimbursementCents: 10000,
        });
        expect(result.byPerson).toEqual([
            {
                personName: 'Edson',
                splitsCount: 2,
                totalAmountCents: 30000,
                reimbursableAmountCents: 30000,
                pendingReimbursementCents: 20000,
                receivedReimbursementCents: 10000,
            },
            {
                personName: 'Maria',
                splitsCount: 1,
                totalAmountCents: 5000,
                reimbursableAmountCents: 0,
                pendingReimbursementCents: 0,
                receivedReimbursementCents: 0,
            },
        ]);
    });
});