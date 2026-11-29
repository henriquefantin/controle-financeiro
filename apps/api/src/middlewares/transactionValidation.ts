import { z } from 'zod';

const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);
const allTransactionTypeEnum = z.enum([
  'INCOME',
  'EXPENSE',
  'TRANSFER',
  'INVOICE_PAYMENT',
]);
const costNatureEnum = z.enum(['FIXED', 'VARIABLE', 'SUBSCRIPTION', 'SEASONAL']);
const transactionStatusEnum = z.enum([
  'PENDING',
  'PAID',
  'OVERDUE',
  'CANCELLED',
]);
const invoiceStatusEnum = z.enum(['OPEN', 'CLOSED', 'PAID']);

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD.')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'Data inválida no calendário.');

const monthOnlySchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês deve estar no formato YYYY-MM.');

const paidAtSchema = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isNaN(Date.parse(value)),
    'paidAt deve ser YYYY-MM-DD ou ISO 8601 válido.',
  );

const errorResponseSchema = z.object({
  message: z.string(),
  errors: z
    .array(
      z.object({
        field: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
});

const invoiceSummarySchema = z.object({
  id: z.string(),
  referenceYear: z.number(),
  referenceMonth: z.number(),
  closingDate: z.string(),
  dueDate: z.string(),
  status: invoiceStatusEnum,
});

const transactionResponseSchema = z.object({
  id: z.string(),
  description: z.string(),
  type: allTransactionTypeEnum,
  costNature: costNatureEnum.nullable(),
  amountCents: z.number(),
  installmentNumber: z.number().nullable(),
  totalInstallments: z.number().nullable(),
  transactionDate: z.string(),
  dueDate: z.string(),
  paidAt: z.string().nullable(),
  status: transactionStatusEnum,
  notes: z.string().nullable(),
  accountId: z.string(),
  categoryId: z.string().nullable(),
  subcategoryId: z.string().nullable(),
  merchantId: z.string().nullable(),
  invoiceId: z.string().nullable(),
  installmentGroupId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  account: z.object({
    id: z.string(),
    name: z.string(),
    type: z.enum(['CHECKING', 'CASH', 'CREDIT_CARD', 'SAVINGS']),
  }),
  category: z
    .object({
      id: z.string(),
      name: z.string(),
      type: z.enum(['INCOME', 'EXPENSE']),
      color: z.string(),
      icon: z.string().nullable(),
    })
    .nullable(),
  subcategory: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .nullable(),
  merchant: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .nullable(),
  invoice: invoiceSummarySchema.nullable(),
});

const installmentGroupResponseSchema = z.object({
  id: z.string(),
  description: z.string(),
  totalAmountCents: z.number(),
  totalInstallments: z.number(),
  purchaseDate: z.string(),
  createdAt: z.string(),
});

const installmentGroupDetailResponseSchema =
  installmentGroupResponseSchema.extend({
    paidCount: z.number(),
    pendingCount: z.number(),
  });

// ==================== PARAMS & QUERIES ====================

export const transactionParamsSchema = z.object({
  id: z.string().uuid('ID do lançamento inválido.'),
});

export const installmentGroupParamsSchema = z.object({
  id: z.string().uuid('ID do parcelamento inválido.'),
});

export const listTransactionsQuerySchema = z.object({
  month: monthOnlySchema.optional(),
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  type: allTransactionTypeEnum.optional(),
  status: transactionStatusEnum.optional(),
  costNature: costNatureEnum.optional(),
  accountId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  subcategoryId: z.string().uuid().optional(),
  merchantId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  installmentGroupId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const deleteInstallmentGroupQuerySchema = z.object({
  scope: z.enum(['pending', 'all']).default('pending'),
});

// ==================== BODIES ====================

export const createTransactionBodySchema = z
  .object({
    accountId: z.string().uuid('ID da conta inválido.'),
    categoryId: z.string().uuid('ID da categoria inválido.'),
    subcategoryId: z.string().uuid('ID da subcategoria inválido.').nullable().optional(),
    merchantId: z.string().uuid('ID do estabelecimento inválido.').nullable().optional(),
    description: z
      .string()
      .trim()
      .min(2, 'Descrição deve ter pelo menos 2 caracteres.')
      .max(120, 'Descrição deve ter no máximo 120 caracteres.'),
    type: transactionTypeEnum,
    costNature: costNatureEnum.nullable().optional(),
    amountCents: z
      .number()
      .int('O valor em centavos deve ser um número inteiro.')
      .min(1, 'O valor deve ser maior que zero.'),
    totalInstallments: z
      .number()
      .int('O número de parcelas deve ser inteiro.')
      .min(1, 'Mínimo de 1 parcela.')
      .max(60, 'Máximo de 60 parcelas.')
      .default(1),
    transactionDate: dateOnlySchema,
    dueDate: dateOnlySchema.optional(),
    status: z.enum(['PENDING', 'PAID']).default('PENDING'),
    paidAt: paidAtSchema.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'EXPENSE' && !data.costNature) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['costNature'],
        message: 'Despesas exigem a natureza do custo (costNature).',
      });
    }

    if (data.type === 'INCOME' && data.costNature) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['costNature'],
        message: 'Receitas não devem possuir natureza de custo (costNature).',
      });
    }

    if (data.totalInstallments > 1) {
      if (data.type === 'INCOME') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['totalInstallments'],
          message: 'Apenas despesas podem ser parceladas.',
        });
      }

      if (data.amountCents < data.totalInstallments) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amountCents'],
          message:
            'O valor total em centavos deve ser maior ou igual ao número de parcelas.',
        });
      }

      if (data.status !== 'PENDING') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['status'],
          message: 'Lançamentos parcelados devem ser criados com status PENDING.',
        });
      }
    }

    if (data.status !== 'PAID' && data.paidAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paidAt'],
        message: 'paidAt só pode ser informado quando status for PAID.',
      });
    }
  });

export const updateTransactionBodySchema = z
  .object({
    accountId: z.string().uuid('ID da conta inválido.').optional(),
    categoryId: z.string().uuid('ID da categoria inválido.').optional(),
    subcategoryId: z.string().uuid('ID da subcategoria inválido.').nullable().optional(),
    merchantId: z.string().uuid('ID do estabelecimento inválido.').nullable().optional(),
    description: z.string().trim().min(2).max(120).optional(),
    costNature: costNatureEnum.nullable().optional(),
    amountCents: z.number().int().min(1).optional(),
    transactionDate: dateOnlySchema.optional(),
    dueDate: dateOnlySchema.optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualização.',
  });

export const updateTransactionStatusBodySchema = z
  .object({
    status: transactionStatusEnum,
    paidAt: paidAtSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status !== 'PAID' && data.paidAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paidAt'],
        message: 'paidAt só pode ser enviado quando status for PAID.',
      });
    }
  });

export const updateInstallmentGroupBodySchema = z
  .object({
    description: z.string().trim().min(2).max(120).optional(),
    categoryId: z.string().uuid('ID da categoria inválido.').optional(),
    subcategoryId: z.string().uuid('ID da subcategoria inválido.').nullable().optional(),
    merchantId: z.string().uuid('ID do estabelecimento inválido.').nullable().optional(),
    costNature: costNatureEnum.optional(),
    pendingInstallmentAmountCents: z
      .number()
      .int('O valor da parcela deve ser inteiro em centavos.')
      .min(1, 'O valor da parcela deve ser maior que zero.')
      .optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar as parcelas pendentes.',
  });

// ==================== TIPOS INFERIDOS ====================

export type TransactionParams = z.infer<typeof transactionParamsSchema>;
export type InstallmentGroupParams = z.infer<typeof installmentGroupParamsSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type DeleteInstallmentGroupQuery = z.infer<
  typeof deleteInstallmentGroupQuerySchema
>;
export type CreateTransactionBody = z.infer<typeof createTransactionBodySchema>;
export type UpdateTransactionBody = z.infer<typeof updateTransactionBodySchema>;
export type UpdateTransactionStatusBody = z.infer<
  typeof updateTransactionStatusBodySchema
>;
export type UpdateInstallmentGroupBody = z.infer<
  typeof updateInstallmentGroupBodySchema
>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const listTransactionsSchema = {
  tags: ['Transactions'],
  summary: 'Lista lançamentos filtrados com paginação e totalizadores',
  security: [{ bearerAuth: [] }],
  querystring: listTransactionsQuerySchema,
  response: {
    200: z.object({
      transactions: z.array(transactionResponseSchema),
      pagination: z.object({
        page: z.number(),
        pageSize: z.number(),
        total: z.number(),
        totalPages: z.number(),
      }),
      summary: z.object({
        totalIncomeCents: z.number(),
        totalExpenseCents: z.number(),
        balanceCents: z.number(),
      }),
    }),
    401: errorResponseSchema,
  },
};

export const getTransactionByIdSchema = {
  tags: ['Transactions'],
  summary: 'Retorna detalhes de um lançamento específico',
  security: [{ bearerAuth: [] }],
  params: transactionParamsSchema,
  response: {
    200: z.object({ transaction: transactionResponseSchema }),
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const createTransactionSchema = {
  tags: ['Transactions'],
  summary:
    'Cria um lançamento simples (1x) ou parcelamento automático (X/Y) com alocação de fatura',
  security: [{ bearerAuth: [] }],
  body: createTransactionBodySchema,
  response: {
    201: z.object({
      installmentGroup: installmentGroupResponseSchema.nullable(),
      transactions: z.array(transactionResponseSchema),
    }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const updateTransactionSchema = {
  tags: ['Transactions'],
  summary: 'Atualiza dados de um lançamento existente',
  security: [{ bearerAuth: [] }],
  params: transactionParamsSchema,
  body: updateTransactionBodySchema,
  response: {
    200: z.object({ transaction: transactionResponseSchema }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const updateTransactionStatusSchema = {
  tags: ['Transactions'],
  summary: 'Altera o status do lançamento (PENDING, PAID, OVERDUE, CANCELLED)',
  security: [{ bearerAuth: [] }],
  params: transactionParamsSchema,
  body: updateTransactionStatusBodySchema,
  response: {
    200: z.object({ transaction: transactionResponseSchema }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const deleteTransactionSchema = {
  tags: ['Transactions'],
  summary: 'Remove um lançamento simples (não parcelado)',
  security: [{ bearerAuth: [] }],
  params: transactionParamsSchema,
  response: {
    200: z.object({ message: z.string() }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const getInstallmentGroupByIdSchema = {
  tags: ['Installments'],
  summary: 'Retorna o resumo do parcelamento e todas as parcelas X/Y ordenadas',
  security: [{ bearerAuth: [] }],
  params: installmentGroupParamsSchema,
  response: {
    200: z.object({
      installmentGroup: installmentGroupDetailResponseSchema,
      transactions: z.array(transactionResponseSchema),
    }),
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const updateInstallmentGroupSchema = {
  tags: ['Installments'],
  summary:
    'Edita descrição, taxonomia ou valor apenas das parcelas PENDING (preservando parcelas PAID)',
  security: [{ bearerAuth: [] }],
  params: installmentGroupParamsSchema,
  body: updateInstallmentGroupBodySchema,
  response: {
    200: z.object({
      installmentGroup: installmentGroupDetailResponseSchema,
      transactions: z.array(transactionResponseSchema),
    }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};

export const deleteInstallmentGroupSchema = {
  tags: ['Installments'],
  summary:
    'Remove o parcelamento (scope=all sem parcelas pagas) ou cancela/remove apenas parcelas pendentes (scope=pending)',
  security: [{ bearerAuth: [] }],
  params: installmentGroupParamsSchema,
  querystring: deleteInstallmentGroupQuerySchema,
  response: {
    200: z.object({
      message: z.string(),
      deletedCount: z.number(),
      preservedPaidCount: z.number(),
    }),
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
  },
};