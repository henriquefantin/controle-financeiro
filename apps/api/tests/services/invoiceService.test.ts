import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import { AppError } from '../../src/errors/AppError.js';
import {
    payInvoiceService,
    reverseInvoicePaymentService,
    updateInvoiceStatusService,
} from '../../src/services/InvoiceService.js';

function makeInvoiceDetail(overrides: Record<string, unknown> = {}) {
    return {
        id: 'inv-1',
        accountId: 'acc-card',
        referenceYear: 2026,
        referenceMonth: 12,
        closingDate: new Date('2026-12-20T00:00:00.000Z'),
        dueDate: new Date('2027-01-01T00:00:00.000Z'),
        status: 'OPEN',
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        updatedAt: new Date('2026-12-01T00:00:00.000Z'),
        account: {
            id: 'acc-card',
            name: 'Cartão MercadoPago',
            closingDay: 20,
            dueDay: 1,
            creditLimitCents: 500000,
        },
        expenses: [
            {
                id: 'exp-1',
                description: 'Compra Compartilhada',
                costNature: 'VARIABLE',
                amountCents: 100000,
                installmentNumber: 1,
                totalInstallments: 2,
                installmentGroupId: 'grp-1',
                transactionDate: new Date('2026-12-10T00:00:00.000Z'),
                dueDate: new Date('2027-01-01T00:00:00.000Z'),
                paidAt: null,
                status: 'PENDING',
                notes: null,
                category: {
                    id: 'cat-1',
                    name: 'Compras & Casa',
                    color: '#eab308',
                    icon: null,
                },
                subcategory: null,
                merchant: null,
                splits: [
                    {
                        id: 'sp-1',
                        personName: 'Edson',
                        amountCents: 20000,
                        isReimbursable: true,
                        reimbursementStatus: 'PENDING',
                        receivedAt: null,
                    },
                ],
            },
        ],
        payments: [],
        ...overrides,
    };
}

function makePaymentRecord(amountCents: number) {
    return {
        id: 'pay-1',
        description: 'Pagamento Fatura Cartão MercadoPago (12/2026)',
        amountCents,
        transactionDate: new Date('2026-12-28T00:00:00.000Z'),
        dueDate: new Date('2027-01-01T00:00:00.000Z'),
        paidAt: new Date('2026-12-28T12:00:00.000Z'),
        status: 'PAID',
        notes: null,
        account: {
            id: 'acc-checking',
            name: 'Conta Caixa',
            type: 'CHECKING',
        },
    };
}

describe('InvoiceService — pagamento de fatura (payInvoiceService)', () => {
    it('quita integralmente pelo valor BRUTO (ignora abatimento de rateio) e marca despesas como PAID', async () => {
        const openInvoice = makeInvoiceDetail();
        const paymentRecord = makePaymentRecord(100000);
        const paidInvoice = makeInvoiceDetail({
            status: 'PAID',
            expenses: [
                {
                    ...openInvoice.expenses[0],
                    status: 'PAID',
                    paidAt: new Date('2026-12-28T12:00:00.000Z'),
                },
            ],
            payments: [paymentRecord],
        });

        vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
            id: 'acc-checking',
            name: 'Conta Caixa',
            type: 'CHECKING',
            isArchived: false,
        } as never);
        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce(
            openInvoice as never,
        );
        vi.mocked(prisma.transaction.create).mockResolvedValueOnce(
            paymentRecord as never,
        );
        vi.mocked(prisma.creditCardInvoice.update).mockResolvedValueOnce(
            {} as never,
        );
        vi.mocked(prisma.transaction.updateMany).mockResolvedValueOnce({
            count: 1,
        } as never);
        vi.mocked(
            prisma.creditCardInvoice.findUniqueOrThrow,
        ).mockResolvedValueOnce(paidInvoice as never);

        const result = await payInvoiceService('user-1', 'inv-1', {
            paymentAccountId: 'acc-checking',
            paymentDate: '2026-12-28',
        });

        // Registra INVOICE_PAYMENT com valor bruto (100000), não líquido (80000)
        expect(prisma.transaction.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    type: 'INVOICE_PAYMENT',
                    invoiceId: null,
                    paidInvoiceId: 'inv-1',
                    amountCents: 100000,
                    status: 'PAID',
                }),
            }),
        );

        // Atualiza fatura e despesas vinculadas atomicamente
        expect(prisma.creditCardInvoice.update).toHaveBeenCalledWith({
            where: { id: 'inv-1' },
            data: { status: 'PAID' },
        });
        expect(prisma.transaction.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    userId: 'user-1',
                    invoiceId: 'inv-1',
                    status: { in: ['PENDING', 'OVERDUE'] },
                },
                data: expect.objectContaining({ status: 'PAID' }),
            }),
        );

        expect(result.invoice.status).toBe('PAID');
        expect(result.invoice.summary.netTotalCents).toBe(80000);
        expect(result.invoice.summary.remainingAmountCents).toBe(0);
    });

    it('registra pagamento parcial sem marcar a fatura ou as despesas como PAID', async () => {
        const openInvoice = makeInvoiceDetail();
        const partialPayment = makePaymentRecord(40000);
        const updatedInvoice = makeInvoiceDetail({
            status: 'OPEN',
            payments: [partialPayment],
        });

        vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
            id: 'acc-checking',
            name: 'Conta Caixa',
            type: 'CHECKING',
            isArchived: false,
        } as never);
        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce(
            openInvoice as never,
        );
        vi.mocked(prisma.transaction.create).mockResolvedValueOnce(
            partialPayment as never,
        );
        vi.mocked(
            prisma.creditCardInvoice.findUniqueOrThrow,
        ).mockResolvedValueOnce(updatedInvoice as never);

        const result = await payInvoiceService('user-1', 'inv-1', {
            paymentAccountId: 'acc-checking',
            amountCents: 40000,
            paymentDate: '2026-12-28',
        });

        expect(prisma.creditCardInvoice.update).not.toHaveBeenCalled();
        expect(prisma.transaction.updateMany).not.toHaveBeenCalled();
        expect(result.invoice.status).toBe('OPEN');
        expect(result.invoice.summary.paidAmountCents).toBe(40000);
        expect(result.invoice.summary.remainingAmountCents).toBe(60000);
    });

    it('bloqueia pagamento utilizando outra conta do tipo CREDIT_CARD', async () => {
        vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
            id: 'acc-other-card',
            name: 'Outro Cartão',
            type: 'CREDIT_CARD',
            isArchived: false,
        } as never);

        await expect(
            payInvoiceService('user-1', 'inv-1', {
                paymentAccountId: 'acc-other-card',
            }),
        ).rejects.toMatchObject({
            statusCode: 400,
        });

        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('bloqueia pagamento acima do saldo restante da fatura', async () => {
        const partiallyPaidInvoice = makeInvoiceDetail({
            payments: [makePaymentRecord(40000)],
        });

        vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
            id: 'acc-checking',
            name: 'Conta Caixa',
            type: 'CHECKING',
            isArchived: false,
        } as never);
        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce(
            partiallyPaidInvoice as never,
        );

        await expect(
            payInvoiceService('user-1', 'inv-1', {
                paymentAccountId: 'acc-checking',
                amountCents: 60001,
            }),
        ).rejects.toBeInstanceOf(AppError);

        expect(prisma.transaction.create).not.toHaveBeenCalled();
    });
});

describe('InvoiceService — estorno e alteração manual de status', () => {
    it('estorna pagamento de fatura já fechada: reverte status para CLOSED e despesas para PENDING', async () => {
        const pastClosingDate = new Date('2020-01-20T00:00:00.000Z');
        const reloadedAfterDelete = makeInvoiceDetail({
            status: 'PAID',
            closingDate: pastClosingDate,
            payments: [],
        });
        const finalClosedInvoice = makeInvoiceDetail({
            status: 'CLOSED',
            closingDate: pastClosingDate,
            payments: [],
        });

        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce({
            id: 'inv-1',
            status: 'PAID',
            closingDate: pastClosingDate,
        } as never);
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
            id: 'pay-1',
        } as never);
        vi.mocked(prisma.transaction.delete).mockResolvedValueOnce({} as never);
        vi.mocked(prisma.creditCardInvoice.findUniqueOrThrow)
            .mockResolvedValueOnce(reloadedAfterDelete as never)
            .mockResolvedValueOnce(finalClosedInvoice as never);
        vi.mocked(prisma.creditCardInvoice.update).mockResolvedValueOnce(
            {} as never,
        );
        vi.mocked(prisma.transaction.updateMany).mockResolvedValueOnce({
            count: 1,
        } as never);

        const result = await reverseInvoicePaymentService(
            'user-1',
            'inv-1',
            'pay-1',
        );

        expect(prisma.transaction.delete).toHaveBeenCalledWith({
            where: { id: 'pay-1' },
        });
        expect(prisma.creditCardInvoice.update).toHaveBeenCalledWith({
            where: { id: 'inv-1' },
            data: { status: 'CLOSED' },
        });
        expect(prisma.transaction.updateMany).toHaveBeenCalledWith({
            where: { userId: 'user-1', invoiceId: 'inv-1', status: 'PAID' },
            data: { status: 'PENDING', paidAt: null },
        });
        expect(result.invoice.status).toBe('CLOSED');
    });

    it('estorna pagamento de fatura com fechamento futuro: reverte status para OPEN', async () => {
        const futureClosingDate = new Date('2099-12-20T00:00:00.000Z');
        const reloadedAfterDelete = makeInvoiceDetail({
            status: 'PAID',
            closingDate: futureClosingDate,
            payments: [],
        });
        const finalOpenInvoice = makeInvoiceDetail({
            status: 'OPEN',
            closingDate: futureClosingDate,
            payments: [],
        });

        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce({
            id: 'inv-1',
            status: 'PAID',
            closingDate: futureClosingDate,
        } as never);
        vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
            id: 'pay-1',
        } as never);
        vi.mocked(prisma.transaction.delete).mockResolvedValueOnce({} as never);
        vi.mocked(prisma.creditCardInvoice.findUniqueOrThrow)
            .mockResolvedValueOnce(reloadedAfterDelete as never)
            .mockResolvedValueOnce(finalOpenInvoice as never);
        vi.mocked(prisma.creditCardInvoice.update).mockResolvedValueOnce(
            {} as never,
        );
        vi.mocked(prisma.transaction.updateMany).mockResolvedValueOnce({
            count: 1,
        } as never);

        const result = await reverseInvoicePaymentService(
            'user-1',
            'inv-1',
            'pay-1',
        );

        expect(prisma.creditCardInvoice.update).toHaveBeenCalledWith({
            where: { id: 'inv-1' },
            data: { status: 'OPEN' },
        });
        expect(result.invoice.status).toBe('OPEN');
    });

    it('bloqueia alteração manual de status para fatura já quitada (PAID)', async () => {
        vi.mocked(prisma.creditCardInvoice.findFirst).mockResolvedValueOnce(
            makeInvoiceDetail({
                status: 'PAID',
                payments: [makePaymentRecord(100000)],
            }) as never,
        );

        await expect(
            updateInvoiceStatusService('user-1', 'inv-1', { status: 'OPEN' }),
        ).rejects.toMatchObject({ statusCode: 400 });
    });
});