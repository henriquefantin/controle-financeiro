import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    copyBudgetsMonthService,
    upsertBudgetService,
} from '../../src/services/BudgetService.js';

describe('BudgetService — criação e atualização (upsertBudgetService)', () => {
    it('bloqueia criação de orçamento para categoria do tipo INCOME', async () => {
        vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
            id: 'cat-income',
            type: 'INCOME',
            isArchived: false,
        } as never);

        await expect(
            upsertBudgetService('user-1', {
                referenceYear: 2026,
                referenceMonth: 12,
                categoryId: 'cat-income',
                plannedAmountCents: 100000,
            }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('bloqueia orçamento quando a subcategoria não pertence à categoria informada', async () => {
        vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
            id: 'cat-1',
            type: 'EXPENSE',
            isArchived: false,
        } as never);
        vi.mocked(prisma.subcategory.findFirst).mockResolvedValueOnce({
            id: 'sub-other',
            categoryId: 'cat-2',
            isArchived: false,
        } as never);

        await expect(
            upsertBudgetService('user-1', {
                referenceYear: 2026,
                referenceMonth: 12,
                categoryId: 'cat-1',
                subcategoryId: 'sub-other',
                plannedAmountCents: 30000,
            }),
        ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('atualiza orçamento existente (created: false) e recalcula estouro líquido abatendo reembolso', async () => {
        vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
            id: 'cat-1',
            type: 'EXPENSE',
            isArchived: false,
        } as never);
        vi.mocked(prisma.budget.findFirst).mockResolvedValueOnce({
            id: 'bud-1',
        } as never);
        vi.mocked(prisma.budget.update).mockResolvedValueOnce({
            id: 'bud-1',
            referenceYear: 2026,
            referenceMonth: 12,
            categoryId: 'cat-1',
            subcategoryId: null,
            plannedAmountCents: 40000,
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            updatedAt: new Date('2026-12-05T00:00:00.000Z'),
            category: {
                id: 'cat-1',
                name: 'Compras & Casa',
                color: '#eab308',
                icon: null,
            },
            subcategory: null,
        } as never);

        // Gastos no mês: 65000 bruto - 20000 reembolsável = 45000 líquido (112.5% -> EXCEEDED)
        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
            {
                amountCents: 45000,
                categoryId: 'cat-1',
                subcategoryId: 'sub-1',
                subcategory: { id: 'sub-1', name: 'Eletrônicos' },
                splits: [{ amountCents: 20000 }],
            },
            {
                amountCents: 20000,
                categoryId: 'cat-1',
                subcategoryId: 'sub-2',
                subcategory: { id: 'sub-2', name: 'Vestuário' },
                splits: [],
            },
        ] as never);

        const result = await upsertBudgetService('user-1', {
            referenceYear: 2026,
            referenceMonth: 12,
            categoryId: 'cat-1',
            plannedAmountCents: 40000,
        });

        expect(result.created).toBe(false);
        expect(result.budget.grossSpentCents).toBe(65000);
        expect(result.budget.reimbursableCents).toBe(20000);
        expect(result.budget.actualAmountCents).toBe(45000);
        expect(result.budget.exceededAmountCents).toBe(5000);
        expect(result.budget.remainingAmountCents).toBe(-5000);
        expect(result.budget.usagePercent).toBe(112.5);
        expect(result.budget.status).toBe('EXCEEDED');
    });
});

describe('BudgetService — cópia mensal (copyBudgetsMonthService)', () => {
    const sourceBudgets = [
        {
            id: 'src-1',
            categoryId: 'cat-new',
            subcategoryId: null,
            plannedAmountCents: 50000,
            category: { isArchived: false },
            subcategory: null,
        },
        {
            id: 'src-2',
            categoryId: 'cat-existing',
            subcategoryId: null,
            plannedAmountCents: 40000,
            category: { isArchived: false },
            subcategory: null,
        },
        {
            id: 'src-3',
            categoryId: 'cat-archived',
            subcategoryId: null,
            plannedAmountCents: 20000,
            category: { isArchived: true },
            subcategory: null,
        },
    ];

    it('mantém idempotência com overwrite: false e ignora categorias arquivadas', async () => {
        vi.mocked(prisma.budget.findMany)
            .mockResolvedValueOnce(sourceBudgets as never)
            .mockResolvedValueOnce([
                { id: 'tgt-2', categoryId: 'cat-existing', subcategoryId: null },
            ] as never);
        vi.mocked(prisma.budget.create).mockResolvedValueOnce({} as never);

        const result = await copyBudgetsMonthService('user-1', {
            sourceYear: 2026,
            sourceMonth: 12,
            targetYear: 2027,
            targetMonth: 1,
            overwrite: false,
        });

        expect(result).toEqual({
            source: '2026-12',
            target: '2027-01',
            createdCount: 1,
            updatedCount: 0,
            skippedCount: 2,
        });
        expect(prisma.budget.create).toHaveBeenCalledTimes(1);
        expect(prisma.budget.update).not.toHaveBeenCalled();
    });

    it('sobrescreve orçamentos existentes quando overwrite: true mantendo descarte de arquivados', async () => {
        vi.mocked(prisma.budget.findMany)
            .mockResolvedValueOnce(sourceBudgets as never)
            .mockResolvedValueOnce([
                { id: 'tgt-2', categoryId: 'cat-existing', subcategoryId: null },
            ] as never);
        vi.mocked(prisma.budget.create).mockResolvedValueOnce({} as never);
        vi.mocked(prisma.budget.update).mockResolvedValueOnce({} as never);

        const result = await copyBudgetsMonthService('user-1', {
            sourceYear: 2026,
            sourceMonth: 12,
            targetYear: 2027,
            targetMonth: 1,
            overwrite: true,
        });

        expect(result).toEqual({
            source: '2026-12',
            target: '2027-01',
            createdCount: 1,
            updatedCount: 1,
            skippedCount: 1,
        });
        expect(prisma.budget.update).toHaveBeenCalledWith({
            where: { id: 'tgt-2' },
            data: { plannedAmountCents: 40000 },
        });
    });
});