import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
    createRecurringRuleService,
    generateRecurringTransactionsService,
    listRecurringAlertsService,
} from '../../src/services/RecurringRuleService.js';

afterEach(() => {
    vi.useRealTimers();
});

function makeRuleWithRelations(overrides: Record<string, unknown> = {}) {
    return {
        id: 'rule-1',
        accountId: 'acc-chk',
        categoryId: 'cat-1',
        subcategoryId: null,
        merchantId: null,
        description: 'Streaming Promo',
        type: 'EXPENSE',
        costNature: 'SUBSCRIPTION',
        expectedAmountCents: 4990,
        isVariableAmount: false,
        dayOfMonth: 15,
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: null,
        cancelReminderDate: new Date('2026-12-10T00:00:00.000Z'),
        isActive: true,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
        account: {
            id: 'acc-chk',
            name: 'Conta Caixa',
            type: 'CHECKING',
            isArchived: false,
        },
        category: {
            id: 'cat-1',
            name: 'Assinaturas',
            type: 'EXPENSE',
            color: '#6366f1',
            icon: null,
        },
        subcategory: null,
        merchant: null,
        ...overrides,
    };
}

describe('RecurringRuleService — validações e geração mensal', () => {
    it('bloqueia criação de receita recorrente em conta CREDIT_CARD', async () => {
        vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
            id: 'acc-card',
            type: 'CREDIT_CARD',
            isArchived: false,
        } as never);

        await expect(
            createRecurringRuleService('user-1', {
                accountId: 'acc-card',
                categoryId: 'cat-inc',
                description: 'Salário no Cartão',
                type: 'INCOME',
                costNature: 'FIXED',
                expectedAmountCents: 500000,
                isVariableAmount: false,
                dayOfMonth: 5,
                startDate: '2026-12-01',
                isActive: true,
            }),
        ).rejects.toMatchObject({ statusCode: 400 });

        expect(prisma.recurringRule.create).not.toHaveBeenCalled();
    });

    it('gera variável (com nota e clamping dia 31->28), receita (costNature null) e assinatura no cartão (com fatura)', async () => {
        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([
            {
                id: 'rule-var',
                accountId: 'acc-chk',
                categoryId: 'cat-exp',
                subcategoryId: null,
                merchantId: null,
                description: 'Luz',
                type: 'EXPENSE',
                costNature: 'VARIABLE',
                expectedAmountCents: 18000,
                isVariableAmount: true,
                dayOfMonth: 31,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-chk',
                    type: 'CHECKING',
                    closingDay: null,
                    dueDay: null,
                    isArchived: false,
                },
            },
            {
                id: 'rule-inc',
                accountId: 'acc-chk',
                categoryId: 'cat-inc',
                subcategoryId: null,
                merchantId: null,
                description: 'Salário',
                type: 'INCOME',
                costNature: 'FIXED',
                expectedAmountCents: 650000,
                isVariableAmount: false,
                dayOfMonth: 5,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-chk',
                    type: 'CHECKING',
                    closingDay: null,
                    dueDay: null,
                    isArchived: false,
                },
            },
            {
                id: 'rule-sub',
                accountId: 'acc-card',
                categoryId: 'cat-sub',
                subcategoryId: null,
                merchantId: null,
                description: 'Streaming',
                type: 'EXPENSE',
                costNature: 'SUBSCRIPTION',
                expectedAmountCents: 4990,
                isVariableAmount: false,
                dayOfMonth: 15,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-card',
                    type: 'CREDIT_CARD',
                    closingDay: 20,
                    dueDay: 1,
                    isArchived: false,
                },
            },
        ] as never);

        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([] as never);
        vi.mocked(prisma.transaction.findFirst)
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(null);

        vi.mocked(prisma.creditCardInvoice.createMany).mockResolvedValueOnce({
            count: 1,
        } as never);
        vi.mocked(prisma.creditCardInvoice.findMany).mockResolvedValueOnce([
            {
                id: 'inv-mar',
                referenceYear: 2026,
                referenceMonth: 3,
                closingDate: new Date('2026-02-20T00:00:00.000Z'),
                dueDate: new Date('2026-03-01T00:00:00.000Z'),
                status: 'OPEN',
            },
        ] as never);

        vi.mocked(prisma.transaction.create)
            .mockResolvedValueOnce({
                id: 'tx-var',
                recurringRuleId: 'rule-var',
                description: 'Luz',
                type: 'EXPENSE',
                costNature: 'VARIABLE',
                amountCents: 18000,
                transactionDate: new Date('2026-02-28T00:00:00.000Z'),
                dueDate: new Date('2026-02-28T00:00:00.000Z'),
                status: 'PENDING',
                invoiceId: null,
                notes: 'Valor estimado (variável) — confirme o valor real da conta.',
            } as never)
            .mockResolvedValueOnce({
                id: 'tx-inc',
                recurringRuleId: 'rule-inc',
                description: 'Salário',
                type: 'INCOME',
                costNature: null,
                amountCents: 650000,
                transactionDate: new Date('2026-02-05T00:00:00.000Z'),
                dueDate: new Date('2026-02-05T00:00:00.000Z'),
                status: 'PENDING',
                invoiceId: null,
                notes: null,
            } as never)
            .mockResolvedValueOnce({
                id: 'tx-sub',
                recurringRuleId: 'rule-sub',
                description: 'Streaming',
                type: 'EXPENSE',
                costNature: 'SUBSCRIPTION',
                amountCents: 4990,
                transactionDate: new Date('2026-02-15T00:00:00.000Z'),
                dueDate: new Date('2026-03-01T00:00:00.000Z'),
                status: 'PENDING',
                invoiceId: 'inv-mar',
                notes: null,
            } as never);

        const result = await generateRecurringTransactionsService('user-1', {
            month: '2026-02',
        });

        expect(result.summary).toEqual({
            evaluatedCount: 3,
            createdCount: 3,
            skippedCount: 0,
        });

        // 1. Variável: dia 31 ajustado para 28/02 e nota automática preenchida
        expect(prisma.transaction.create).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                data: expect.objectContaining({
                    transactionDate: new Date('2026-02-28T00:00:00.000Z'),
                    notes: expect.stringContaining('Valor estimado'),
                }),
            }),
        );

        // 2. Receita: grava costNature: null
        expect(prisma.transaction.create).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                data: expect.objectContaining({
                    type: 'INCOME',
                    costNature: null,
                }),
            }),
        );

        // 3. Assinatura no cartão: vincula fatura de 03/2026 e dueDate 2026-03-01
        expect(prisma.transaction.create).toHaveBeenNthCalledWith(
            3,
            expect.objectContaining({
                data: expect.objectContaining({
                    invoiceId: 'inv-mar',
                    dueDate: new Date('2026-03-01T00:00:00.000Z'),
                }),
            }),
        );
    });

    it('ignora regras já geradas, com conta arquivada ou fora do período de vigência', async () => {
        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([
            {
                id: 'rule-dup',
                description: 'Condomínio',
                dayOfMonth: 10,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-1',
                    type: 'CHECKING',
                    closingDay: null,
                    dueDay: null,
                    isArchived: false,
                },
            },
            {
                id: 'rule-arch',
                description: 'Conta Antiga',
                dayOfMonth: 12,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-2',
                    type: 'CHECKING',
                    closingDay: null,
                    dueDay: null,
                    isArchived: true,
                },
            },
            {
                id: 'rule-ended',
                description: 'Curso Encerrado',
                dayOfMonth: 15,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: new Date('2026-11-30T00:00:00.000Z'),
                account: {
                    id: 'acc-1',
                    type: 'CHECKING',
                    closingDay: null,
                    dueDay: null,
                    isArchived: false,
                },
            },
        ] as never);

        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
            { recurringRuleId: 'rule-dup' },
        ] as never);

        const result = await generateRecurringTransactionsService('user-1', {
            month: '2026-12',
        });

        expect(result.summary).toEqual({
            evaluatedCount: 3,
            createdCount: 0,
            skippedCount: 3,
        });
        expect(result.skipped.map((s) => s.reason)).toEqual([
            'ALREADY_GENERATED',
            'ARCHIVED_ACCOUNT',
            'OUT_OF_DATE_RANGE',
        ]);
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('registra INVOICE_UNAVAILABLE quando a fatura destino já está paga sem abortar a execução', async () => {
        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([
            {
                id: 'rule-card',
                accountId: 'acc-card',
                categoryId: 'cat-1',
                subcategoryId: null,
                merchantId: null,
                description: 'Assinatura Cartão',
                type: 'EXPENSE',
                costNature: 'SUBSCRIPTION',
                expectedAmountCents: 3990,
                isVariableAmount: false,
                dayOfMonth: 10,
                startDate: new Date('2026-01-01T00:00:00.000Z'),
                endDate: null,
                account: {
                    id: 'acc-card',
                    type: 'CREDIT_CARD',
                    closingDay: 20,
                    dueDay: 1,
                    isArchived: false,
                },
            },
        ] as never);
        vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([] as never);
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce(null);
        vi.mocked(prisma.creditCardInvoice.createMany).mockResolvedValueOnce({
            count: 0,
        } as never);
        vi.mocked(prisma.creditCardInvoice.findMany).mockResolvedValueOnce([
            {
                id: 'inv-paid',
                referenceYear: 2027,
                referenceMonth: 1,
                closingDate: new Date('2026-12-20T00:00:00.000Z'),
                dueDate: new Date('2027-01-01T00:00:00.000Z'),
                status: 'PAID',
            },
        ] as never);

        const result = await generateRecurringTransactionsService('user-1', {
            month: '2026-12',
        });

        expect(result.summary.createdCount).toBe(0);
        expect(result.skipped).toEqual([
            expect.objectContaining({
                ruleId: 'rule-card',
                reason: 'INVOICE_UNAVAILABLE',
            }),
        ]);
    });

    it('classifica alertas de cancelamento em OVERDUE, TODAY e UPCOMING', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'));

        vi.mocked(prisma.recurringRule.findMany).mockResolvedValueOnce([
            makeRuleWithRelations({
                id: 'r-overdue',
                cancelReminderDate: new Date('2026-12-04T00:00:00.000Z'),
            }),
            makeRuleWithRelations({
                id: 'r-today',
                cancelReminderDate: new Date('2026-12-06T00:00:00.000Z'),
            }),
            makeRuleWithRelations({
                id: 'r-upcoming',
                cancelReminderDate: new Date('2026-12-16T00:00:00.000Z'),
            }),
        ] as never);

        const result = await listRecurringAlertsService('user-1', {
            daysAhead: 30,
            includeOverdue: true,
        });

        expect(result.referenceDate).toBe('2026-12-06');
        expect(
            result.alerts.map((a) => ({
                id: a.rule.id,
                daysUntilReminder: a.daysUntilReminder,
                urgency: a.urgency,
            })),
        ).toEqual([
            { id: 'r-overdue', daysUntilReminder: -2, urgency: 'OVERDUE' },
            { id: 'r-today', daysUntilReminder: 0, urgency: 'TODAY' },
            { id: 'r-upcoming', daysUntilReminder: 10, urgency: 'UPCOMING' },
        ]);
    });
});