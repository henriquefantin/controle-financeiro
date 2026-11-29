import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    computeDiffPercent,
    computeSplitBreakdown,
    getDashboardForecastService,
} from '../../src/services/DashboardService.js';

describe('Dashboard — helpers de rateio e variação MoM', () => {
    it('separa reembolsos recebidos, pendentes e ignora não reembolsáveis', () => {
        const result = computeSplitBreakdown(15000, [
            {
                amountCents: 5000,
                isReimbursable: true,
                reimbursementStatus: 'RECEIVED',
            },
            {
                amountCents: 3000,
                isReimbursable: true,
                reimbursementStatus: 'PENDING',
            },
            {
                amountCents: 2000,
                isReimbursable: false,
                reimbursementStatus: 'PENDING',
            },
        ]);

        expect(result).toEqual({
            reimbursableCents: 8000,
            receivedCents: 5000,
            pendingCents: 3000,
            netCents: 7000,
        });
    });

    it('calcula variação percentual MoM e retorna null quando base anterior é zero', () => {
        expect(computeDiffPercent(12000, 10000)).toBe(20);
        expect(computeDiffPercent(8000, 10000)).toBe(-20);
        expect(computeDiffPercent(5000, 0)).toBeNull();
    });
});

describe('Dashboard Forecast — projeção sem dupla contagem e alívio de parcelas', () => {
    it('não duplica recorrências já geradas (conta e cartão) e calcula folga de parcelas encerradas', async () => {
        // 1ª chamada transaction.findMany: existingTransactions (lançamentos com dueDate no horizonte)
        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
            // Salário de dez/2026 já materializado no banco
            {
                id: 'tx-salary-dec',
                type: 'INCOME',
                amountCents: 650000,
                dueDate: new Date('2026-12-05T00:00:00.000Z'),
                installmentGroupId: null,
                installmentNumber: null,
                totalInstallments: null,
                recurringRuleId: 'rule-salary',
                installmentGroup: null,
                splits: [],
            },
            // Assinatura no cartão comprada em 15/12/2026 que cai na fatura de 01/2027
            {
                id: 'tx-stream-dec',
                type: 'EXPENSE',
                amountCents: 4990,
                dueDate: new Date('2027-01-01T00:00:00.000Z'),
                installmentGroupId: null,
                installmentNumber: null,
                totalInstallments: null,
                recurringRuleId: 'rule-streaming',
                installmentGroup: null,
                splits: [],
            },
            // Última parcela (3/3) de um parcelamento em 01/2027 com rateio reembolsável de R$ 200
            {
                id: 'tx-inst-3',
                type: 'EXPENSE',
                amountCents: 50000,
                dueDate: new Date('2027-01-10T00:00:00.000Z'),
                installmentGroupId: 'group-tv',
                installmentNumber: 3,
                totalInstallments: 3,
                recurringRuleId: null,
                installmentGroup: { id: 'group-tv', description: 'TV Samsung' },
                splits: [
                    {
                        amountCents: 20000,
                        isReimbursable: true,
                        reimbursementStatus: 'PENDING',
                    },
                ],
            },
        ] as never);

        // 2ª chamada transaction.findMany: existingRecurringGenerated (idempotência por transactionDate)
        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
            {
                recurringRuleId: 'rule-salary',
                transactionDate: new Date('2026-12-05T00:00:00.000Z'),
            },
            {
                recurringRuleId: 'rule-streaming',
                transactionDate: new Date('2026-12-15T00:00:00.000Z'),
            },
        ] as never);

        // Regras ativas
        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([
            {
                id: 'rule-salary',
                type: 'INCOME',
                costNature: 'FIXED',
                expectedAmountCents: 650000,
                isVariableAmount: false,
                dayOfMonth: 5,
                startDate: new Date('2026-12-01T00:00:00.000Z'),
                endDate: null,
                account: { type: 'CHECKING', closingDay: null, dueDay: null },
            },
            {
                id: 'rule-streaming',
                type: 'EXPENSE',
                costNature: 'SUBSCRIPTION',
                expectedAmountCents: 4990,
                isVariableAmount: false,
                dayOfMonth: 15,
                startDate: new Date('2026-12-01T00:00:00.000Z'),
                endDate: null,
                account: { type: 'CREDIT_CARD', closingDay: 20, dueDay: 1 },
            },
        ] as never);

        const forecast = await getDashboardForecastService('user-1', {
            months: 3,
            startMonth: '2026-12',
            includeVariableRecurring: true,
        });

        const [dec2026, jan2027, feb2027] = forecast.months;

        // Dez/2026: salário confirmado sem duplicação; streaming de dez vai vencer só em jan/2027
        expect(dec2026.income.confirmedCents).toBe(650000);
        expect(dec2026.income.projectedRecurringCents).toBe(0);
        expect(dec2026.expenses.totalGrossCents).toBe(0);

        // Jan/2027: salário projetado; streaming já existente (não duplicado!); parcela 3/3 encerra aqui
        expect(jan2027.income.projectedRecurringCents).toBe(650000);
        expect(jan2027.expenses.existingRecurringGrossCents).toBe(4990);
        expect(jan2027.expenses.projectedSubscriptionRecurringCents).toBe(0);
        expect(jan2027.expenses.installmentsGrossCents).toBe(50000);
        expect(jan2027.expenses.installmentsNetCents).toBe(30000);
        expect(jan2027.endingInstallments).toHaveLength(1);
        expect(jan2027.endingInstallments[0].description).toBe('TV Samsung');

        // Fev/2027: streaming projetado (ocorrência de 15/01/2027 -> fatura 02/2027) + folga liberada da TV
        expect(feb2027.expenses.projectedSubscriptionRecurringCents).toBe(4990);
        expect(feb2027.freedFromPreviousMonthGrossCents).toBe(50000);
        expect(feb2027.freedFromPreviousMonthNetCents).toBe(30000);
        expect(forecast.horizonSummary.totalFreedByEndingInstallmentsNetCents).toBe(
            30000,
        );
    });

    it('filtra recorrências variáveis quando includeVariableRecurring é false', async () => {
        vi.mocked(prisma.transaction.findMany)
            .mockResolvedValueOnce([] as never)
            .mockResolvedValueOnce([] as never);
        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([] as never);

        await getDashboardForecastService('user-1', {
            months: 2,
            startMonth: '2026-12',
            includeVariableRecurring: false,
        });

        expect(prisma.recurringRule.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    isVariableAmount: false,
                }),
            }),
        );
    });
});