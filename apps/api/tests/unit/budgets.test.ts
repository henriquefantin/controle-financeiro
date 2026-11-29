import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    listBudgetsService,
    resolveBudgetStatus,
    roundPercent,
} from '../../src/services/BudgetService.js';

describe('Orçamentos — helpers de percentual e status', () => {
    it('classifica corretamente ON_TRACK, WARNING e EXCEEDED', () => {
        expect(resolveBudgetStatus(0)).toBe('ON_TRACK');
        expect(resolveBudgetStatus(79.99)).toBe('ON_TRACK');
        expect(resolveBudgetStatus(80)).toBe('WARNING');
        expect(resolveBudgetStatus(100)).toBe('WARNING');
        expect(resolveBudgetStatus(100.01)).toBe('EXCEEDED');
    });

    it('arredonda percentuais em duas casas decimais e retorna 0 se planejado <= 0', () => {
        expect(roundPercent(25000, 30000)).toBe(83.33);
        expect(roundPercent(45000, 40000)).toBe(112.5);
        expect(roundPercent(1000, 0)).toBe(0);
    });
});

describe('Orçamentos — listBudgetsService (reembolsos + anti-dupla contagem)', () => {
    it('abate reembolsos no realizado e evita dupla contagem entre categoria pai e subcategoria filha', async () => {
        const now = new Date('2026-12-01T00:00:00.000Z');

        vi.mocked(prisma.budget.findMany).mockResolvedValueOnce([
            {
                id: 'budget-compras',
                referenceYear: 2026,
                referenceMonth: 12,
                categoryId: 'cat-compras',
                subcategoryId: null,
                plannedAmountCents: 50000,
                createdAt: now,
                updatedAt: now,
                category: {
                    id: 'cat-compras',
                    name: 'Compras & Casa',
                    color: '#3b82f6',
                    icon: 'shopping-bag',
                },
                subcategory: null,
            },
            {
                id: 'budget-eletronicos',
                referenceYear: 2026,
                referenceMonth: 12,
                categoryId: 'cat-compras',
                subcategoryId: 'sub-eletronicos',
                plannedAmountCents: 30000,
                createdAt: now,
                updatedAt: now,
                category: {
                    id: 'cat-compras',
                    name: 'Compras & Casa',
                    color: '#3b82f6',
                    icon: 'shopping-bag',
                },
                subcategory: {
                    id: 'sub-eletronicos',
                    name: 'Eletrônicos',
                },
            },
            {
                id: 'budget-veiculo',
                referenceYear: 2026,
                referenceMonth: 12,
                categoryId: 'cat-veiculo',
                subcategoryId: null,
                plannedAmountCents: 40000,
                createdAt: now,
                updatedAt: now,
                category: {
                    id: 'cat-veiculo',
                    name: 'Veículo',
                    color: '#f59e0b',
                    icon: 'car',
                },
                subcategory: null,
            },
        ] as never);

        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
            {
                amountCents: 45000,
                categoryId: 'cat-compras',
                subcategoryId: 'sub-eletronicos',
                subcategory: { id: 'sub-eletronicos', name: 'Eletrônicos' },
                splits: [{ amountCents: 20000 }], // Reembolso do Edson
            },
            {
                amountCents: 20000,
                categoryId: 'cat-compras',
                subcategoryId: 'sub-vestuario',
                subcategory: { id: 'sub-vestuario', name: 'Vestuário' },
                splits: [],
            },
            {
                amountCents: 35000,
                categoryId: 'cat-veiculo',
                subcategoryId: null,
                subcategory: null,
                splits: [],
            },
        ] as never);

        const result = await listBudgetsService('user-1', {
            year: 2026,
            month: 12,
        });

        const compras = result.budgets.find((b) => b.id === 'budget-compras')!;
        const eletronicos = result.budgets.find(
            (b) => b.id === 'budget-eletronicos',
        )!;

        // Categoria inteira soma Eletrônicos líquido (25000) + Vestuário (20000)
        expect(compras.grossSpentCents).toBe(65000);
        expect(compras.reimbursableCents).toBe(20000);
        expect(compras.actualAmountCents).toBe(45000);
        expect(compras.usagePercent).toBe(90);
        expect(compras.status).toBe('WARNING');
        expect(compras.subcategoryBreakdown).toHaveLength(2);
        expect(compras.subcategoryBreakdown[0].subcategoryName).toBe('Eletrônicos');

        // Subcategoria filha mede apenas Eletrônicos
        expect(eletronicos.actualAmountCents).toBe(25000);
        expect(eletronicos.usagePercent).toBe(83.33);

        // Summary global NÃO soma Eletrônicos duas vezes (50000 + 40000 = 90000)
        expect(result.summary).toEqual({
            budgetsCount: 3,
            totalPlannedCents: 90000,
            totalGrossSpentCents: 100000,
            totalReimbursableCents: 20000,
            totalActualCents: 80000,
            totalRemainingCents: 10000,
            overallUsagePercent: 88.89,
            onTrackCount: 0,
            warningCount: 3,
            exceededCount: 0,
        });
    });
});