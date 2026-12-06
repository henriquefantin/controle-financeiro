import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma.js';
import {
  createTransactionService,
  deleteInstallmentGroupService,
  deleteTransactionService,
  updateInstallmentGroupService,
} from '../../src/services/TransactionService.js';

function makeTransactionRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'tx-1',
    description: 'Notebook',
    type: 'EXPENSE',
    costNature: 'VARIABLE',
    amountCents: 3334,
    installmentNumber: 1,
    totalInstallments: 3,
    transactionDate: new Date('2026-10-25T00:00:00.000Z'),
    dueDate: new Date('2026-12-01T00:00:00.000Z'),
    paidAt: null,
    status: 'PENDING',
    notes: null,
    accountId: 'acc-card',
    categoryId: 'cat-1',
    subcategoryId: null,
    merchantId: null,
    invoiceId: 'inv-1',
    installmentGroupId: 'grp-1',
    createdAt: new Date('2026-10-25T10:00:00.000Z'),
    updatedAt: new Date('2026-10-25T10:00:00.000Z'),
    account: { id: 'acc-card', name: 'Cartão Nubank', type: 'CREDIT_CARD' },
    category: {
      id: 'cat-1',
      name: 'Eletrônicos',
      type: 'EXPENSE',
      color: '#3b82f6',
      icon: null,
    },
    subcategory: null,
    merchant: null,
    invoice: {
      id: 'inv-1',
      referenceYear: 2026,
      referenceMonth: 12,
      closingDate: new Date('2026-11-20T00:00:00.000Z'),
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      status: 'OPEN',
    },
    ...overrides,
  };
}

describe('TransactionService — criação e motor de parcelamento', () => {
  it('cria parcelamento 3x em cartão com resto de centavos na 1ª parcela e aloca faturas após o fechamento', async () => {
    const resolvedInvoices = [
      {
        id: 'inv-1',
        referenceYear: 2026,
        referenceMonth: 12,
        closingDate: new Date('2026-11-20T00:00:00.000Z'),
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        status: 'OPEN',
      },
      {
        id: 'inv-2',
        referenceYear: 2027,
        referenceMonth: 1,
        closingDate: new Date('2026-12-20T00:00:00.000Z'),
        dueDate: new Date('2027-01-01T00:00:00.000Z'),
        status: 'OPEN',
      },
      {
        id: 'inv-3',
        referenceYear: 2027,
        referenceMonth: 2,
        closingDate: new Date('2027-01-20T00:00:00.000Z'),
        dueDate: new Date('2027-02-01T00:00:00.000Z'),
        status: 'OPEN',
      },
    ];

    vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
      id: 'acc-card',
      type: 'CREDIT_CARD',
      closingDay: 20,
      dueDay: 1,
      isArchived: false,
    } as never);
    vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
      id: 'cat-1',
      type: 'EXPENSE',
      isArchived: false,
    } as never);
    vi.mocked(prisma.creditCardInvoice.createMany).mockResolvedValueOnce({
      count: 3,
    } as never);
    vi.mocked(prisma.creditCardInvoice.findMany).mockResolvedValueOnce(
      resolvedInvoices as never,
    );
    vi.mocked(prisma.installmentGroup.create).mockResolvedValueOnce({
      id: 'grp-1',
      description: 'Notebook',
      totalAmountCents: 10000,
      totalInstallments: 3,
      purchaseDate: new Date('2026-10-25T00:00:00.000Z'),
      createdAt: new Date('2026-10-25T10:00:00.000Z'),
    } as never);
    vi.mocked(prisma.transaction.createMany).mockResolvedValueOnce({
      count: 3,
    } as never);
    vi.mocked(prisma.transaction.findMany).mockResolvedValueOnce([
      makeTransactionRecord({
        id: 'tx-1',
        amountCents: 3334,
        installmentNumber: 1,
        invoiceId: 'inv-1',
        invoice: resolvedInvoices[0],
      }),
      makeTransactionRecord({
        id: 'tx-2',
        amountCents: 3333,
        installmentNumber: 2,
        invoiceId: 'inv-2',
        dueDate: resolvedInvoices[1].dueDate,
        invoice: resolvedInvoices[1],
      }),
      makeTransactionRecord({
        id: 'tx-3',
        amountCents: 3333,
        installmentNumber: 3,
        invoiceId: 'inv-3',
        dueDate: resolvedInvoices[2].dueDate,
        invoice: resolvedInvoices[2],
      }),
    ] as never);

    const result = await createTransactionService('user-1', {
      accountId: 'acc-card',
      categoryId: 'cat-1',
      description: 'Notebook',
      type: 'EXPENSE',
      costNature: 'VARIABLE',
      amountCents: 10000,
      totalInstallments: 3,
      transactionDate: '2026-10-25',
      status: 'PENDING',
    });

    expect(prisma.transaction.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          amountCents: 3334,
          installmentNumber: 1,
          totalInstallments: 3,
          invoiceId: 'inv-1',
          status: 'PENDING',
        }),
        expect.objectContaining({
          amountCents: 3333,
          installmentNumber: 2,
          totalInstallments: 3,
          invoiceId: 'inv-2',
          status: 'PENDING',
        }),
        expect.objectContaining({
          amountCents: 3333,
          installmentNumber: 3,
          totalInstallments: 3,
          invoiceId: 'inv-3',
          status: 'PENDING',
        }),
      ],
    });
    expect(result.installmentGroup?.totalAmountCents).toBe(10000);
    expect(result.transactions).toHaveLength(3);
  });

  it('bloqueia criação de compra no cartão de crédito já com status PAID', async () => {
    vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
      id: 'acc-card',
      type: 'CREDIT_CARD',
      closingDay: 20,
      dueDay: 1,
      isArchived: false,
    } as never);
    vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
      id: 'cat-1',
      type: 'EXPENSE',
      isArchived: false,
    } as never);

    await expect(
      createTransactionService('user-1', {
        accountId: 'acc-card',
        categoryId: 'cat-1',
        description: 'Compra Inválida',
        type: 'EXPENSE',
        costNature: 'VARIABLE',
        amountCents: 5000,
        totalInstallments: 1,
        transactionDate: '2026-12-10',
        status: 'PAID',
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('bloqueia lançamento de receita (INCOME) em conta CREDIT_CARD', async () => {
    vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
      id: 'acc-card',
      type: 'CREDIT_CARD',
      closingDay: 20,
      dueDay: 1,
      isArchived: false,
    } as never);

    await expect(
      createTransactionService('user-1', {
        accountId: 'acc-card',
        categoryId: 'cat-inc',
        description: 'Salário no cartão',
        type: 'INCOME',
        amountCents: 500000,
        totalInstallments: 1,
        transactionDate: '2026-12-05',
        status: 'PAID',
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('bloqueia lançamento no cartão quando a fatura alvo já está PAID', async () => {
    vi.mocked(prisma.account.findFirst).mockResolvedValueOnce({
      id: 'acc-card',
      type: 'CREDIT_CARD',
      closingDay: 20,
      dueDay: 1,
      isArchived: false,
    } as never);
    vi.mocked(prisma.category.findFirst).mockResolvedValueOnce({
      id: 'cat-1',
      type: 'EXPENSE',
      isArchived: false,
    } as never);
    vi.mocked(prisma.creditCardInvoice.createMany).mockResolvedValueOnce({
      count: 0,
    } as never);
    vi.mocked(prisma.creditCardInvoice.findMany).mockResolvedValueOnce([
      {
        id: 'inv-paid',
        referenceYear: 2026,
        referenceMonth: 12,
        closingDate: new Date('2026-11-20T00:00:00.000Z'),
        dueDate: new Date('2026-12-01T00:00:00.000Z'),
        status: 'PAID',
      },
    ] as never);

    await expect(
      createTransactionService('user-1', {
        accountId: 'acc-card',
        categoryId: 'cat-1',
        description: 'Compra em fatura paga',
        type: 'EXPENSE',
        costNature: 'VARIABLE',
        amountCents: 10000,
        totalInstallments: 1,
        transactionDate: '2026-11-10',
        status: 'PENDING',
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });
});

describe('TransactionService — manutenção e proteção de parcelamentos', () => {
  it('bloqueia exclusão isolada de parcela vinculada a um InstallmentGroup', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValueOnce({
      id: 'tx-1',
      installmentGroupId: 'grp-1',
    } as never);

    await expect(
      deleteTransactionService('user-1', 'tx-1'),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(prisma.transaction.delete).not.toHaveBeenCalled();
  });

  it('bloqueia deleteInstallmentGroup com scope=all quando já existem parcelas pagas', async () => {
    vi.mocked(prisma.installmentGroup.findFirst).mockResolvedValueOnce({
      id: 'grp-1',
      transactions: [
        { id: 'tx-1', status: 'PAID', amountCents: 3334 },
        { id: 'tx-2', status: 'PENDING', amountCents: 3333 },
      ],
    } as never);

    await expect(
      deleteInstallmentGroupService('user-1', 'grp-1', { scope: 'all' }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('remove apenas parcelas pendentes em scope=pending e recalcula o grupo preservando o histórico pago', async () => {
    vi.mocked(prisma.installmentGroup.findFirst).mockResolvedValueOnce({
      id: 'grp-1',
      transactions: [
        { id: 'tx-1', status: 'PAID', amountCents: 3334 },
        { id: 'tx-2', status: 'PENDING', amountCents: 3333 },
        { id: 'tx-3', status: 'OVERDUE', amountCents: 3333 },
      ],
    } as never);
    vi.mocked(prisma.transaction.deleteMany).mockResolvedValueOnce({
      count: 2,
    } as never);
    vi.mocked(prisma.installmentGroup.update).mockResolvedValueOnce(
      {} as never,
    );

    const result = await deleteInstallmentGroupService('user-1', 'grp-1', {
      scope: 'pending',
    });

    expect(prisma.transaction.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        installmentGroupId: 'grp-1',
        status: { in: ['PENDING', 'OVERDUE'] },
      },
    });
    expect(prisma.installmentGroup.update).toHaveBeenCalledWith({
      where: { id: 'grp-1' },
      data: {
        totalAmountCents: 3334,
        totalInstallments: 1,
      },
    });
    expect(result.deletedCount).toBe(2);
    expect(result.preservedPaidCount).toBe(1);
  });

  it('atualiza somente parcelas PENDING preservando valores PAID no cálculo do total do grupo', async () => {
    vi.mocked(prisma.installmentGroup.findFirst)
      .mockResolvedValueOnce({
        id: 'grp-1',
        description: 'Notebook',
        totalAmountCents: 10000,
        totalInstallments: 3,
        transactions: [
          {
            id: 'tx-1',
            status: 'PAID',
            amountCents: 3334,
            categoryId: 'cat-1',
            subcategoryId: null,
            splits: [],
          },
          {
            id: 'tx-2',
            status: 'PENDING',
            amountCents: 3333,
            categoryId: 'cat-1',
            subcategoryId: null,
            splits: [],
          },
          {
            id: 'tx-3',
            status: 'PENDING',
            amountCents: 3333,
            categoryId: 'cat-1',
            subcategoryId: null,
            splits: [],
          },
        ],
      } as never)
      .mockResolvedValueOnce({
        id: 'grp-1',
        description: 'Notebook Atualizado',
        totalAmountCents: 11334,
        totalInstallments: 3,
        purchaseDate: new Date('2026-10-25T00:00:00.000Z'),
        createdAt: new Date('2026-10-25T10:00:00.000Z'),
        transactions: [
          makeTransactionRecord({ id: 'tx-1', status: 'PAID', amountCents: 3334 }),
          makeTransactionRecord({ id: 'tx-2', status: 'PENDING', amountCents: 4000 }),
          makeTransactionRecord({ id: 'tx-3', status: 'PENDING', amountCents: 4000 }),
        ],
      } as never);
    vi.mocked(prisma.transaction.updateMany).mockResolvedValueOnce({
      count: 2,
    } as never);
    vi.mocked(prisma.installmentGroup.update).mockResolvedValueOnce(
      {} as never,
    );

    const result = await updateInstallmentGroupService('user-1', 'grp-1', {
      description: 'Notebook Atualizado',
      pendingInstallmentAmountCents: 4000,
    });

    expect(prisma.transaction.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        installmentGroupId: 'grp-1',
        status: 'PENDING',
      },
      data: expect.objectContaining({
        description: 'Notebook Atualizado',
        amountCents: 4000,
      }),
    });
    expect(prisma.installmentGroup.update).toHaveBeenCalledWith({
      where: { id: 'grp-1' },
      data: {
        description: 'Notebook Atualizado',
        totalAmountCents: 11334, // 3334 (PAID) + 2 * 4000 (PENDING)
      },
    });
    expect(result.installmentGroup.paidCount).toBe(1);
    expect(result.installmentGroup.pendingCount).toBe(2);
  });
});