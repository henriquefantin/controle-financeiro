import { describe, expect, it } from 'vitest';
import { resolveProjectedInvoiceReferenceMonth } from '../../src/services/DashboardService.js';
import {
    computeInvoiceSummary,
    parseDateOnly,
} from '../../src/services/InvoiceService.js';

describe('Fatura — cálculo Bruto vs. Reembolsável vs. Líquido vs. Pago', () => {
    it('abate apenas rateios reembolsáveis e mantém o bruto intacto para o boleto', () => {
        const summary = computeInvoiceSummary({
            expenses: [
                {
                    amountCents: 12000,
                    status: 'PENDING',
                    splits: [
                        { amountCents: 5000, isReimbursable: true }, // Edson
                        { amountCents: 2000, isReimbursable: false }, // Vivian (não reembolsável)
                    ],
                },
                {
                    amountCents: 3334,
                    status: 'PENDING',
                    splits: [{ amountCents: 3334, isReimbursable: true }], // Kauterine 100%
                },
            ],
            payments: [],
        });

        expect(summary).toEqual({
            grossTotalCents: 15334,
            reimbursableTotalCents: 8334,
            netTotalCents: 7000,
            paidAmountCents: 0,
            remainingAmountCents: 15334,
            expensesCount: 2,
            paymentsCount: 0,
        });
    });

    it('ignora despesas CANCELLED e pagamentos não quitados nos totais', () => {
        const summary = computeInvoiceSummary({
            expenses: [
                { amountCents: 10000, status: 'PENDING', splits: [] },
                { amountCents: 50000, status: 'CANCELLED', splits: [] },
            ],
            payments: [
                { amountCents: 4000, status: 'PAID' },
                { amountCents: 6000, status: 'PENDING' },
            ],
        });

        expect(summary.grossTotalCents).toBe(10000);
        expect(summary.paidAmountCents).toBe(4000);
        expect(summary.remainingAmountCents).toBe(6000);
        expect(summary.expensesCount).toBe(1);
        expect(summary.paymentsCount).toBe(1);
    });

    it('impede que abatimentos ou pagamentos excedentes gerem valores negativos', () => {
        const summary = computeInvoiceSummary({
            expenses: [
                {
                    amountCents: 5000,
                    status: 'PAID',
                    splits: [{ amountCents: 8000, isReimbursable: true }],
                },
            ],
            payments: [{ amountCents: 7000, status: 'PAID' }],
        });

        expect(summary.reimbursableTotalCents).toBe(5000);
        expect(summary.netTotalCents).toBe(0);
        expect(summary.remainingAmountCents).toBe(0);
    });
});

describe('Cartão de crédito — alocação por closingDay e dueDay', () => {
    it('cartão fecha dia 25 e vence dia 5 (dueDay <= closingDay)', () => {
        // No dia do corte -> vence no mês seguinte
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-03-25'), 25, 5),
        ).toEqual({ year: 2026, month: 4 });

        // Após o corte -> rola um ciclo extra
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-03-26'), 25, 5),
        ).toEqual({ year: 2026, month: 5 });

        // Virada de ano após corte de dezembro
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-12-26'), 25, 5),
        ).toEqual({ year: 2027, month: 2 });
    });

    it('cartão fecha dia 10 e vence dia 20 (dueDay > closingDay)', () => {
        // Até o fechamento -> vence no mesmo mês
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-03-10'), 10, 20),
        ).toEqual({ year: 2026, month: 3 });

        // Após o fechamento -> vence no mês seguinte
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-03-11'), 10, 20),
        ).toEqual({ year: 2026, month: 4 });

        // Virada de ano
        expect(
            resolveProjectedInvoiceReferenceMonth(parseDateOnly('2026-12-15'), 10, 20),
        ).toEqual({ year: 2027, month: 1 });
    });
});