import { z } from 'zod';

const costNatureEnum = z.enum([
    'FIXED',
    'VARIABLE',
    'SUBSCRIPTION',
    'SEASONAL',
]);
const invoiceStatusEnum = z.enum(['OPEN', 'CLOSED', 'PAID']);
const budgetStatusEnum = z.enum(['ON_TRACK', 'WARNING', 'EXCEEDED']);
const alertUrgencyEnum = z.enum(['OVERDUE', 'TODAY', 'UPCOMING']);

const monthOnlySchema = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês deve estar no formato YYYY-MM.');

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

// ==================== QUERIES ====================

export const dashboardSummaryQuerySchema = z.object({
    year: z.coerce
        .number()
        .int('Ano inválido.')
        .min(2000, 'Ano mínimo é 2000.')
        .max(2100, 'Ano máximo é 2100.')
        .optional(),
    month: z.coerce
        .number()
        .int('Mês inválido.')
        .min(1, 'Mês deve ser entre 1 e 12.')
        .max(12, 'Mês deve ser entre 1 e 12.')
        .optional(),
});

export const dashboardForecastQuerySchema = z.object({
    months: z.coerce
        .number()
        .int('Quantidade de meses deve ser inteira.')
        .min(1, 'Informe pelo menos 1 mês.')
        .max(24, 'O limite máximo de projeção é 24 meses.')
        .default(6),
    startMonth: monthOnlySchema.optional(),
    includeVariableRecurring: z
        .enum(['true', 'false'])
        .default('true')
        .transform((value) => value === 'true'),
});

// ==================== RESPONSE SCHEMAS (SUMMARY) ====================

const subcategorySummaryItemSchema = z.object({
    subcategoryId: z.string().nullable(),
    name: z.string(),
    grossAmountCents: z.number(),
    reimbursableAmountCents: z.number(),
    netAmountCents: z.number(),
    sharePercent: z.number(),
    transactionsCount: z.number(),
});

const categorySummaryItemSchema = z.object({
    categoryId: z.string().nullable(),
    name: z.string(),
    color: z.string(),
    icon: z.string().nullable(),
    grossAmountCents: z.number(),
    reimbursableAmountCents: z.number(),
    netAmountCents: z.number(),
    sharePercent: z.number(),
    transactionsCount: z.number(),
    subcategories: z.array(subcategorySummaryItemSchema),
});

const costNatureSummaryItemSchema = z.object({
    costNature: costNatureEnum,
    grossAmountCents: z.number(),
    reimbursableAmountCents: z.number(),
    netAmountCents: z.number(),
    sharePercent: z.number(),
    transactionsCount: z.number(),
});

const dashboardInvoiceItemSchema = z.object({
    id: z.string(),
    accountId: z.string(),
    accountName: z.string(),
    referenceYear: z.number(),
    referenceMonth: z.number(),
    closingDate: z.string(),
    dueDate: z.string(),
    status: invoiceStatusEnum,
    creditLimitCents: z.number().nullable(),
    grossTotalCents: z.number(),
    reimbursableTotalCents: z.number(),
    netTotalCents: z.number(),
    paidAmountCents: z.number(),
    remainingAmountCents: z.number(),
});

const budgetAlertItemSchema = z.object({
    id: z.string(),
    categoryName: z.string(),
    subcategoryName: z.string().nullable(),
    plannedAmountCents: z.number(),
    actualAmountCents: z.number(),
    exceededAmountCents: z.number(),
    usagePercent: z.number(),
    status: budgetStatusEnum,
});

const cancelReminderAlertSchema = z.object({
    ruleId: z.string(),
    description: z.string(),
    expectedAmountCents: z.number(),
    cancelReminderDate: z.string(),
    daysUntilReminder: z.number(),
    urgency: alertUrgencyEnum,
});

const dashboardSummaryResponseSchema = z.object({
    referenceYear: z.number(),
    referenceMonth: z.number(),
    month: z.string(),
    kpis: z.object({
        totalIncomeCents: z.number(),
        grossExpenseCents: z.number(),
        reimbursableExpenseCents: z.number(),
        netExpenseCents: z.number(),
        netBalanceCents: z.number(),
        savingsRatePercent: z.number(),
        paidExpenseGrossCents: z.number(),
        pendingExpenseGrossCents: z.number(),
        reimbursementsPendingCents: z.number(),
        reimbursementsReceivedCents: z.number(),
    }),
    cashFlow: z.object({
        receivedIncomeCents: z.number(),
        pendingIncomeCents: z.number(),
        directExpensesPaidCents: z.number(),
        directExpensesPendingCents: z.number(),
        invoicesGrossTotalCents: z.number(),
        invoicesPaidCents: z.number(),
        invoicesRemainingCents: z.number(),
        projectedCashOutflowCents: z.number(),
        projectedCashBalanceWithoutReimbursementsCents: z.number(),
        projectedCashBalanceWithReimbursementsCents: z.number(),
    }),
    comparisonWithPreviousMonth: z.object({
        previousMonth: z.string(),
        previousIncomeCents: z.number(),
        incomeDiffCents: z.number(),
        incomeDiffPercent: z.number().nullable(),
        previousNetExpenseCents: z.number(),
        netExpenseDiffCents: z.number(),
        netExpenseDiffPercent: z.number().nullable(),
    }),
    byCategory: z.array(categorySummaryItemSchema),
    byCostNature: z.array(costNatureSummaryItemSchema),
    invoices: z.array(dashboardInvoiceItemSchema),
    budgetsOverview: z.object({
        budgetsCount: z.number(),
        totalPlannedCents: z.number(),
        totalActualCents: z.number(),
        totalRemainingCents: z.number(),
        overallUsagePercent: z.number(),
        onTrackCount: z.number(),
        warningCount: z.number(),
        exceededCount: z.number(),
        topAlerts: z.array(budgetAlertItemSchema),
    }),
    alerts: z.object({
        overdueTransactionsCount: z.number(),
        overdueTransactionsAmountCents: z.number(),
        pendingReimbursementsMonthCents: z.number(),
        pendingReimbursementsAllTimeCents: z.number(),
        upcomingCancelRemindersCount: z.number(),
        cancelReminders: z.array(cancelReminderAlertSchema),
    }),
});

// ==================== RESPONSE SCHEMAS (FORECAST) ====================

const endingInstallmentItemSchema = z.object({
    installmentGroupId: z.string(),
    description: z.string(),
    totalInstallments: z.number(),
    finalInstallmentGrossCents: z.number(),
    finalInstallmentNetCents: z.number(),
});

const forecastMonthItemSchema = z.object({
    year: z.number(),
    month: z.number(),
    label: z.string(),
    income: z.object({
        confirmedCents: z.number(),
        projectedRecurringCents: z.number(),
        totalCents: z.number(),
    }),
    expenses: z.object({
        installmentsGrossCents: z.number(),
        installmentsNetCents: z.number(),
        existingRecurringGrossCents: z.number(),
        existingRecurringNetCents: z.number(),
        existingOtherGrossCents: z.number(),
        existingOtherNetCents: z.number(),
        projectedFixedRecurringCents: z.number(),
        projectedSubscriptionRecurringCents: z.number(),
        projectedVariableRecurringCents: z.number(),
        projectedSeasonalRecurringCents: z.number(),
        projectedRecurringTotalCents: z.number(),
        totalGrossCents: z.number(),
        totalReimbursableCents: z.number(),
        totalNetCents: z.number(),
    }),
    projectedNetBalanceCents: z.number(),
    projectedCashBalanceWithoutReimbursementsCents: z.number(),
    freedFromPreviousMonthGrossCents: z.number(),
    freedFromPreviousMonthNetCents: z.number(),
    endingInstallments: z.array(endingInstallmentItemSchema),
});

const dashboardForecastResponseSchema = z.object({
    startMonth: z.string(),
    endMonth: z.string(),
    monthsCount: z.number(),
    includeVariableRecurring: z.boolean(),
    months: z.array(forecastMonthItemSchema),
    horizonSummary: z.object({
        totalIncomeCents: z.number(),
        totalGrossExpenseCents: z.number(),
        totalNetExpenseCents: z.number(),
        totalNetBalanceCents: z.number(),
        averageMonthlyIncomeCents: z.number(),
        averageMonthlyNetExpenseCents: z.number(),
        averageMonthlyNetBalanceCents: z.number(),
        totalCommittedInstallmentsNetCents: z.number(),
        totalFreedByEndingInstallmentsNetCents: z.number(),
        lowestBalanceMonth: z
            .object({
                label: z.string(),
                projectedNetBalanceCents: z.number(),
            })
            .nullable(),
        highestExpenseMonth: z
            .object({
                label: z.string(),
                totalNetCents: z.number(),
            })
            .nullable(),
    }),
});

// ==================== TIPOS INFERIDOS ====================

export type DashboardSummaryQuery = z.infer<typeof dashboardSummaryQuerySchema>;
export type DashboardForecastQuery = z.infer<
    typeof dashboardForecastQuerySchema
>;

// ==================== SCHEMAS DAS ROTAS (SWAGGER) ====================

export const getDashboardSummarySchema = {
    tags: ['Dashboard'],
    summary:
        'Retorna os KPIs mensais (Competência vs. Caixa), variação MoM, breakdown por categoria/natureza, faturas, orçamentos e alertas',
    security: [{ bearerAuth: [] }],
    querystring: dashboardSummaryQuerySchema,
    response: {
        200: dashboardSummaryResponseSchema,
        400: errorResponseSchema,
        401: errorResponseSchema,
    },
};

export const getDashboardForecastSchema = {
    tags: ['Dashboard'],
    summary:
        'Projeta o orçamento para os próximos N meses combinando parcelas assumidas, lançamentos futuros e recorrências ativas (sem dupla contagem)',
    security: [{ bearerAuth: [] }],
    querystring: dashboardForecastQuerySchema,
    response: {
        200: dashboardForecastResponseSchema,
        400: errorResponseSchema,
        401: errorResponseSchema,
    },
};