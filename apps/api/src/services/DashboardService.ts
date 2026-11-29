import { prisma } from '../config/prisma.js';
import type {
    DashboardForecastQuery,
    DashboardSummaryQuery,
} from '../middlewares/dashboardValidation.js';
import { listBudgetsService } from './BudgetService.js';
import {
    buildClampedUtcDate,
    formatDateOnly,
    parseDateOnly,
} from './InvoiceService.js';
import { listRecurringAlertsService } from './RecurringRuleService.js';

type CostNature = 'FIXED' | 'VARIABLE' | 'SUBSCRIPTION' | 'SEASONAL';

const ALL_COST_NATURES: CostNature[] = [
    'FIXED',
    'VARIABLE',
    'SUBSCRIPTION',
    'SEASONAL',
];

function formatMonthKey(year: number, month: number): string {
    return `${year}-${String(month).padStart(2, '0')}`;
}

function addMonths(
    year: number,
    month: number,
    delta: number,
): { year: number; month: number; } {
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
    };
}

function roundPercent(numerator: number, denominator: number): number {
    if (denominator <= 0) {
        return 0;
    }
    return Math.round((numerator / denominator) * 10000) / 100;
}

export function computeDiffPercent(current: number, previous: number): number | null {
    if (previous <= 0) {
        return null;
    }
    return Math.round(((current - previous) / previous) * 10000) / 100;
}

export function computeSplitBreakdown(
    amountCents: number,
    splits: Array<{
        amountCents: number;
        isReimbursable: boolean;
        reimbursementStatus: 'PENDING' | 'RECEIVED';
    }>,
) {
    let rawReimbursable = 0;
    let rawReceived = 0;

    for (const split of splits) {
        if (!split.isReimbursable) continue;
        rawReimbursable += split.amountCents;
        if (split.reimbursementStatus === 'RECEIVED') {
            rawReceived += split.amountCents;
        }
    }

    const reimbursableCents = Math.min(amountCents, rawReimbursable);
    const receivedCents = Math.min(reimbursableCents, rawReceived);
    const pendingCents = Math.max(0, reimbursableCents - receivedCents);
    const netCents = Math.max(0, amountCents - reimbursableCents);

    return {
        reimbursableCents,
        receivedCents,
        pendingCents,
        netCents,
    };
}

/**
 * Replica a regra de alocação de fatura para projetar em qual mês de vencimento
 * (referenceYear/referenceMonth) uma recorrência no cartão de crédito vai impactar o caixa.
 */
export function resolveProjectedInvoiceReferenceMonth(
    occurrenceDate: Date,
    closingDay: number,
    dueDay: number,
): { year: number; month: number; } {
    const occYear = occurrenceDate.getUTCFullYear();
    const occMonth = occurrenceDate.getUTCMonth() + 1;
    const occDay = occurrenceDate.getUTCDate();

    const closingPeriod =
        occDay <= closingDay
            ? { year: occYear, month: occMonth }
            : addMonths(occYear, occMonth, 1);

    if (dueDay <= closingDay) {
        return addMonths(closingPeriod.year, closingPeriod.month, 1);
    }

    return closingPeriod;
}

// ==================== 1. DASHBOARD SUMMARY ====================

export async function getDashboardSummaryService(
    userId: string,
    query: DashboardSummaryQuery,
) {
    const now = new Date();
    const referenceYear = query.year ?? now.getUTCFullYear();
    const referenceMonth = query.month ?? now.getUTCMonth() + 1;

    const monthStart = new Date(Date.UTC(referenceYear, referenceMonth - 1, 1));
    const nextMonthStart = new Date(Date.UTC(referenceYear, referenceMonth, 1));

    const prev = addMonths(referenceYear, referenceMonth, -1);
    const prevMonthStart = new Date(Date.UTC(prev.year, prev.month - 1, 1));

    const todayUtc = parseDateOnly(formatDateOnly(now));

    const [
        monthTransactions,
        prevMonthTransactions,
        monthInvoices,
        overdueTransactions,
        allPendingSplits,
        budgetsResult,
        recurringAlertsResult,
    ] = await Promise.all([
        prisma.transaction.findMany({
            where: {
                userId,
                type: { in: ['INCOME', 'EXPENSE'] },
                status: { not: 'CANCELLED' },
                dueDate: {
                    gte: monthStart,
                    lt: nextMonthStart,
                },
            },
            select: {
                id: true,
                type: true,
                costNature: true,
                amountCents: true,
                status: true,
                invoiceId: true,
                categoryId: true,
                subcategoryId: true,
                category: {
                    select: {
                        id: true,
                        name: true,
                        color: true,
                        icon: true,
                    },
                },
                subcategory: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                splits: {
                    select: {
                        amountCents: true,
                        isReimbursable: true,
                        reimbursementStatus: true,
                    },
                },
            },
        }),
        prisma.transaction.findMany({
            where: {
                userId,
                type: { in: ['INCOME', 'EXPENSE'] },
                status: { not: 'CANCELLED' },
                dueDate: {
                    gte: prevMonthStart,
                    lt: monthStart,
                },
            },
            select: {
                type: true,
                amountCents: true,
                splits: {
                    where: { isReimbursable: true },
                    select: {
                        amountCents: true,
                        isReimbursable: true,
                        reimbursementStatus: true,
                    },
                },
            },
        }),
        prisma.creditCardInvoice.findMany({
            where: {
                userId,
                referenceYear,
                referenceMonth,
            },
            select: {
                id: true,
                accountId: true,
                referenceYear: true,
                referenceMonth: true,
                closingDate: true,
                dueDate: true,
                status: true,
                account: {
                    select: {
                        name: true,
                        creditLimitCents: true,
                    },
                },
                expenses: {
                    where: { status: { not: 'CANCELLED' } },
                    select: {
                        amountCents: true,
                        splits: {
                            where: { isReimbursable: true },
                            select: { amountCents: true },
                        },
                    },
                },
                payments: {
                    where: { type: 'INVOICE_PAYMENT', status: 'PAID' },
                    select: { amountCents: true },
                },
            },
            orderBy: [{ dueDate: 'asc' }, { account: { name: 'asc' } }],
        }),
        prisma.transaction.findMany({
            where: {
                userId,
                type: 'EXPENSE',
                status: { in: ['PENDING', 'OVERDUE'] },
                dueDate: { lt: todayUtc },
            },
            select: {
                amountCents: true,
            },
        }),
        prisma.transactionSplit.aggregate({
            where: {
                isReimbursable: true,
                reimbursementStatus: 'PENDING',
                transaction: {
                    userId,
                    type: 'EXPENSE',
                    status: { not: 'CANCELLED' },
                },
            },
            _sum: {
                amountCents: true,
            },
        }),
        listBudgetsService(userId, {
            year: referenceYear,
            month: referenceMonth,
        }),
        listRecurringAlertsService(userId, {
            daysAhead: 30,
            includeOverdue: true,
        }),
    ]);

    // 1. Acumuladores de KPIs, Caixa, Categorias e Natureza
    let totalIncomeCents = 0;
    let receivedIncomeCents = 0;
    let pendingIncomeCents = 0;

    let grossExpenseCents = 0;
    let reimbursableExpenseCents = 0;
    let netExpenseCents = 0;
    let paidExpenseGrossCents = 0;
    let pendingExpenseGrossCents = 0;
    let reimbursementsPendingCents = 0;
    let reimbursementsReceivedCents = 0;

    let directExpensesPaidCents = 0;
    let directExpensesPendingCents = 0;

    type SubBucket = {
        subcategoryId: string | null;
        name: string;
        grossAmountCents: number;
        reimbursableAmountCents: number;
        netAmountCents: number;
        transactionsCount: number;
    };

    type CatBucket = {
        categoryId: string | null;
        name: string;
        color: string;
        icon: string | null;
        grossAmountCents: number;
        reimbursableAmountCents: number;
        netAmountCents: number;
        transactionsCount: number;
        subcategories: Map<string, SubBucket>;
    };

    const categoryMap = new Map<string, CatBucket>();
    const natureMap = new Map<
        CostNature,
        {
            grossAmountCents: number;
            reimbursableAmountCents: number;
            netAmountCents: number;
            transactionsCount: number;
        }
    >();

    for (const nature of ALL_COST_NATURES) {
        natureMap.set(nature, {
            grossAmountCents: 0,
            reimbursableAmountCents: 0,
            netAmountCents: 0,
            transactionsCount: 0,
        });
    }

    for (const tx of monthTransactions) {
        if (tx.type === 'INCOME') {
            totalIncomeCents += tx.amountCents;
            if (tx.status === 'PAID') {
                receivedIncomeCents += tx.amountCents;
            } else {
                pendingIncomeCents += tx.amountCents;
            }
            continue;
        }

        // EXPENSE
        const splitInfo = computeSplitBreakdown(tx.amountCents, tx.splits);

        grossExpenseCents += tx.amountCents;
        reimbursableExpenseCents += splitInfo.reimbursableCents;
        netExpenseCents += splitInfo.netCents;
        reimbursementsReceivedCents += splitInfo.receivedCents;
        reimbursementsPendingCents += splitInfo.pendingCents;

        if (tx.status === 'PAID') {
            paidExpenseGrossCents += tx.amountCents;
        } else {
            pendingExpenseGrossCents += tx.amountCents;
        }

        // Despesas diretas (fora de fatura de cartão) para Fluxo de Caixa
        if (tx.invoiceId === null) {
            if (tx.status === 'PAID') {
                directExpensesPaidCents += tx.amountCents;
            } else {
                directExpensesPendingCents += tx.amountCents;
            }
        }

        // Breakdown por Categoria -> Subcategoria
        const catKey = tx.categoryId ?? 'UNCATEGORIZED';
        let catBucket = categoryMap.get(catKey);
        if (!catBucket) {
            catBucket = {
                categoryId: tx.categoryId,
                name: tx.category?.name ?? 'Sem categoria',
                color: tx.category?.color ?? '#94a3b8',
                icon: tx.category?.icon ?? null,
                grossAmountCents: 0,
                reimbursableAmountCents: 0,
                netAmountCents: 0,
                transactionsCount: 0,
                subcategories: new Map(),
            };
            categoryMap.set(catKey, catBucket);
        }

        catBucket.grossAmountCents += tx.amountCents;
        catBucket.reimbursableAmountCents += splitInfo.reimbursableCents;
        catBucket.netAmountCents += splitInfo.netCents;
        catBucket.transactionsCount += 1;

        const subKey = tx.subcategoryId ?? 'NONE';
        let subBucket = catBucket.subcategories.get(subKey);
        if (!subBucket) {
            subBucket = {
                subcategoryId: tx.subcategoryId,
                name: tx.subcategory?.name ?? 'Sem subcategoria',
                grossAmountCents: 0,
                reimbursableAmountCents: 0,
                netAmountCents: 0,
                transactionsCount: 0,
            };
            catBucket.subcategories.set(subKey, subBucket);
        }

        subBucket.grossAmountCents += tx.amountCents;
        subBucket.reimbursableAmountCents += splitInfo.reimbursableCents;
        subBucket.netAmountCents += splitInfo.netCents;
        subBucket.transactionsCount += 1;

        // Breakdown por Natureza do Custo
        const natureKey: CostNature = tx.costNature ?? 'VARIABLE';
        const natureBucket = natureMap.get(natureKey)!;
        natureBucket.grossAmountCents += tx.amountCents;
        natureBucket.reimbursableAmountCents += splitInfo.reimbursableCents;
        natureBucket.netAmountCents += splitInfo.netCents;
        natureBucket.transactionsCount += 1;
    }

    // 2. Resumo das faturas do mês
    let invoicesGrossTotalCents = 0;
    let invoicesPaidCents = 0;
    let invoicesRemainingCents = 0;

    const invoices = monthInvoices.map((inv) => {
        let invGross = 0;
        let invReimb = 0;

        for (const exp of inv.expenses) {
            invGross += exp.amountCents;
            const expReimb = exp.splits.reduce((acc, s) => acc + s.amountCents, 0);
            invReimb += Math.min(exp.amountCents, expReimb);
        }

        const invPaid = inv.payments.reduce((acc, p) => acc + p.amountCents, 0);
        const invNet = Math.max(0, invGross - invReimb);
        const invRemaining = Math.max(0, invGross - invPaid);

        invoicesGrossTotalCents += invGross;
        invoicesPaidCents += invPaid;
        invoicesRemainingCents += invRemaining;

        return {
            id: inv.id,
            accountId: inv.accountId,
            accountName: inv.account.name,
            referenceYear: inv.referenceYear,
            referenceMonth: inv.referenceMonth,
            closingDate: formatDateOnly(inv.closingDate),
            dueDate: formatDateOnly(inv.dueDate),
            status: inv.status,
            creditLimitCents: inv.account.creditLimitCents,
            grossTotalCents: invGross,
            reimbursableTotalCents: invReimb,
            netTotalCents: invNet,
            paidAmountCents: invPaid,
            remainingAmountCents: invRemaining,
        };
    });

    // 3. Comparação com mês anterior (MoM)
    let previousIncomeCents = 0;
    let previousNetExpenseCents = 0;

    for (const tx of prevMonthTransactions) {
        if (tx.type === 'INCOME') {
            previousIncomeCents += tx.amountCents;
        } else {
            const splitInfo = computeSplitBreakdown(tx.amountCents, tx.splits);
            previousNetExpenseCents += splitInfo.netCents;
        }
    }

    // 4. Montagem ordenada dos breakdowns
    const byCategory = [...categoryMap.values()]
        .map((cat) => ({
            categoryId: cat.categoryId,
            name: cat.name,
            color: cat.color,
            icon: cat.icon,
            grossAmountCents: cat.grossAmountCents,
            reimbursableAmountCents: cat.reimbursableAmountCents,
            netAmountCents: cat.netAmountCents,
            sharePercent: roundPercent(cat.netAmountCents, netExpenseCents),
            transactionsCount: cat.transactionsCount,
            subcategories: [...cat.subcategories.values()]
                .map((sub) => ({
                    ...sub,
                    sharePercent: roundPercent(sub.netAmountCents, cat.netAmountCents),
                }))
                .sort((a, b) => b.netAmountCents - a.netAmountCents),
        }))
        .sort((a, b) => b.netAmountCents - a.netAmountCents);

    const byCostNature = ALL_COST_NATURES.map((costNature) => {
        const bucket = natureMap.get(costNature)!;
        return {
            costNature,
            grossAmountCents: bucket.grossAmountCents,
            reimbursableAmountCents: bucket.reimbursableAmountCents,
            netAmountCents: bucket.netAmountCents,
            sharePercent: roundPercent(bucket.netAmountCents, netExpenseCents),
            transactionsCount: bucket.transactionsCount,
        };
    });

    const netBalanceCents = totalIncomeCents - netExpenseCents;
    const projectedCashOutflowCents =
        directExpensesPaidCents + directExpensesPendingCents + invoicesGrossTotalCents;

    const topBudgetAlerts = budgetsResult.budgets
        .filter((b) => b.status === 'EXCEEDED' || b.status === 'WARNING')
        .sort((a, b) => b.usagePercent - a.usagePercent)
        .slice(0, 5)
        .map((b) => ({
            id: b.id,
            categoryName: b.category.name,
            subcategoryName: b.subcategory?.name ?? null,
            plannedAmountCents: b.plannedAmountCents,
            actualAmountCents: b.actualAmountCents,
            exceededAmountCents: b.exceededAmountCents,
            usagePercent: b.usagePercent,
            status: b.status,
        }));

    const overdueTransactionsAmountCents = overdueTransactions.reduce(
        (acc, tx) => acc + tx.amountCents,
        0,
    );

    return {
        referenceYear,
        referenceMonth,
        month: formatMonthKey(referenceYear, referenceMonth),
        kpis: {
            totalIncomeCents,
            grossExpenseCents,
            reimbursableExpenseCents,
            netExpenseCents,
            netBalanceCents,
            savingsRatePercent:
                totalIncomeCents > 0
                    ? Math.round((netBalanceCents / totalIncomeCents) * 10000) / 100
                    : 0,
            paidExpenseGrossCents,
            pendingExpenseGrossCents,
            reimbursementsPendingCents,
            reimbursementsReceivedCents,
        },
        cashFlow: {
            receivedIncomeCents,
            pendingIncomeCents,
            directExpensesPaidCents,
            directExpensesPendingCents,
            invoicesGrossTotalCents,
            invoicesPaidCents,
            invoicesRemainingCents,
            projectedCashOutflowCents,
            projectedCashBalanceWithoutReimbursementsCents:
                totalIncomeCents - projectedCashOutflowCents,
            projectedCashBalanceWithReimbursementsCents:
                totalIncomeCents - projectedCashOutflowCents + reimbursableExpenseCents,
        },
        comparisonWithPreviousMonth: {
            previousMonth: formatMonthKey(prev.year, prev.month),
            previousIncomeCents,
            incomeDiffCents: totalIncomeCents - previousIncomeCents,
            incomeDiffPercent: computeDiffPercent(
                totalIncomeCents,
                previousIncomeCents,
            ),
            previousNetExpenseCents,
            netExpenseDiffCents: netExpenseCents - previousNetExpenseCents,
            netExpenseDiffPercent: computeDiffPercent(
                netExpenseCents,
                previousNetExpenseCents,
            ),
        },
        byCategory,
        byCostNature,
        invoices,
        budgetsOverview: {
            budgetsCount: budgetsResult.summary.budgetsCount,
            totalPlannedCents: budgetsResult.summary.totalPlannedCents,
            totalActualCents: budgetsResult.summary.totalActualCents,
            totalRemainingCents: budgetsResult.summary.totalRemainingCents,
            overallUsagePercent: budgetsResult.summary.overallUsagePercent,
            onTrackCount: budgetsResult.summary.onTrackCount,
            warningCount: budgetsResult.summary.warningCount,
            exceededCount: budgetsResult.summary.exceededCount,
            topAlerts: topBudgetAlerts,
        },
        alerts: {
            overdueTransactionsCount: overdueTransactions.length,
            overdueTransactionsAmountCents,
            pendingReimbursementsMonthCents: reimbursementsPendingCents,
            pendingReimbursementsAllTimeCents:
                allPendingSplits._sum.amountCents ?? 0,
            upcomingCancelRemindersCount: recurringAlertsResult.alerts.length,
            cancelReminders: recurringAlertsResult.alerts.map((item) => ({
                ruleId: item.rule.id,
                description: item.rule.description,
                expectedAmountCents: item.rule.expectedAmountCents,
                cancelReminderDate: item.cancelReminderDate,
                daysUntilReminder: item.daysUntilReminder,
                urgency: item.urgency,
            })),
        },
    };
}

// ==================== 2. DASHBOARD FORECAST (PROJEÇÃO N MESES) ====================

export async function getDashboardForecastService(
    userId: string,
    query: DashboardForecastQuery,
) {
    const { months: monthsCount, startMonth, includeVariableRecurring } = query;

    const now = new Date();
    const [startYear, startMonthNum] = startMonth
        ? startMonth.split('-').map(Number)
        : [now.getUTCFullYear(), now.getUTCMonth() + 1];

    const monthsList = Array.from({ length: monthsCount }, (_, index) => {
        const period = addMonths(startYear, startMonthNum, index);
        return {
            year: period.year,
            month: period.month,
            label: formatMonthKey(period.year, period.month),
        };
    });

    const lastPeriod = monthsList[monthsList.length - 1];
    const prevBeforeStart = addMonths(startYear, startMonthNum, -1);
    const lookbackForCards = addMonths(startYear, startMonthNum, -2);

    // Buscamos dueDate desde 1 mês antes (para calcular folga de parcelas que acabaram no mês anterior)
    const dueRangeStart = new Date(
        Date.UTC(prevBeforeStart.year, prevBeforeStart.month - 1, 1),
    );
    const dueRangeEndExclusive = new Date(
        Date.UTC(lastPeriod.year, lastPeriod.month, 1),
    );

    // Buscamos ocorrências recorrentes já geradas desde 2 meses antes (cobertura de cartão de crédito)
    const recurringTxDateStart = new Date(
        Date.UTC(lookbackForCards.year, lookbackForCards.month - 1, 1),
    );

    const [existingTransactions, existingRecurringGenerated, activeRules] =
        await Promise.all([
            prisma.transaction.findMany({
                where: {
                    userId,
                    type: { in: ['INCOME', 'EXPENSE'] },
                    status: { not: 'CANCELLED' },
                    dueDate: {
                        gte: dueRangeStart,
                        lt: dueRangeEndExclusive,
                    },
                },
                select: {
                    id: true,
                    type: true,
                    amountCents: true,
                    dueDate: true,
                    installmentGroupId: true,
                    installmentNumber: true,
                    totalInstallments: true,
                    recurringRuleId: true,
                    installmentGroup: {
                        select: {
                            id: true,
                            description: true,
                        },
                    },
                    splits: {
                        where: { isReimbursable: true },
                        select: {
                            amountCents: true,
                            isReimbursable: true,
                            reimbursementStatus: true,
                        },
                    },
                },
            }),
            prisma.transaction.findMany({
                where: {
                    userId,
                    recurringRuleId: { not: null },
                    status: { not: 'CANCELLED' },
                    transactionDate: {
                        gte: recurringTxDateStart,
                        lt: dueRangeEndExclusive,
                    },
                },
                select: {
                    recurringRuleId: true,
                    transactionDate: true,
                },
            }),
            prisma.recurringRule.findMany({
                where: {
                    userId,
                    isActive: true,
                    account: {
                        isArchived: false,
                    },
                    ...(includeVariableRecurring ? {} : { isVariableAmount: false }),
                },
                select: {
                    id: true,
                    type: true,
                    costNature: true,
                    expectedAmountCents: true,
                    isVariableAmount: true,
                    dayOfMonth: true,
                    startDate: true,
                    endDate: true,
                    account: {
                        select: {
                            type: true,
                            closingDay: true,
                            dueDay: true,
                        },
                    },
                },
            }),
        ]);

    // Estrutura mutável por mês do horizonte
    type ForecastBucket = {
        year: number;
        month: number;
        label: string;
        incomeConfirmedCents: number;
        incomeProjectedRecurringCents: number;
        installmentsGrossCents: number;
        installmentsNetCents: number;
        existingRecurringGrossCents: number;
        existingRecurringNetCents: number;
        existingOtherGrossCents: number;
        existingOtherNetCents: number;
        projectedFixedRecurringCents: number;
        projectedSubscriptionRecurringCents: number;
        projectedVariableRecurringCents: number;
        projectedSeasonalRecurringCents: number;
        endingInstallments: Array<{
            installmentGroupId: string;
            description: string;
            totalInstallments: number;
            finalInstallmentGrossCents: number;
            finalInstallmentNetCents: number;
        }>;
    };

    const bucketMap = new Map<string, ForecastBucket>();
    for (const item of monthsList) {
        bucketMap.set(item.label, {
            year: item.year,
            month: item.month,
            label: item.label,
            incomeConfirmedCents: 0,
            incomeProjectedRecurringCents: 0,
            installmentsGrossCents: 0,
            installmentsNetCents: 0,
            existingRecurringGrossCents: 0,
            existingRecurringNetCents: 0,
            existingOtherGrossCents: 0,
            existingOtherNetCents: 0,
            projectedFixedRecurringCents: 0,
            projectedSubscriptionRecurringCents: 0,
            projectedVariableRecurringCents: 0,
            projectedSeasonalRecurringCents: 0,
            endingInstallments: [],
        });
    }

    // Guarda parcelas que se encerram no mês anterior ao horizonte (para liberar folga no 1º mês)
    const prevMonthKey = formatMonthKey(prevBeforeStart.year, prevBeforeStart.month);
    let freedBeforeStartGross = 0;
    let freedBeforeStartNet = 0;

    // 1. Aloca transações reais já existentes no banco
    for (const tx of existingTransactions) {
        const dueKey = formatMonthKey(
            tx.dueDate.getUTCFullYear(),
            tx.dueDate.getUTCMonth() + 1,
        );

        const isFinalInstallment =
            tx.type === 'EXPENSE' &&
            tx.installmentGroupId !== null &&
            tx.installmentNumber !== null &&
            tx.totalInstallments !== null &&
            tx.installmentNumber === tx.totalInstallments;

        const splitInfo =
            tx.type === 'EXPENSE'
                ? computeSplitBreakdown(tx.amountCents, tx.splits)
                : null;

        // Captura encerramento de parcela no mês imediatamente anterior ao início do horizonte
        if (dueKey === prevMonthKey) {
            if (isFinalInstallment && splitInfo) {
                freedBeforeStartGross += tx.amountCents;
                freedBeforeStartNet += splitInfo.netCents;
            }
            continue;
        }

        const bucket = bucketMap.get(dueKey);
        if (!bucket) {
            continue;
        }

        if (tx.type === 'INCOME') {
            bucket.incomeConfirmedCents += tx.amountCents;
            continue;
        }

        const netCents = splitInfo!.netCents;

        if (tx.installmentGroupId !== null) {
            bucket.installmentsGrossCents += tx.amountCents;
            bucket.installmentsNetCents += netCents;

            if (isFinalInstallment) {
                bucket.endingInstallments.push({
                    installmentGroupId: tx.installmentGroupId,
                    description: tx.installmentGroup?.description ?? 'Parcelamento',
                    totalInstallments: tx.totalInstallments!,
                    finalInstallmentGrossCents: tx.amountCents,
                    finalInstallmentNetCents: netCents,
                });
            }
        } else if (tx.recurringRuleId !== null) {
            bucket.existingRecurringGrossCents += tx.amountCents;
            bucket.existingRecurringNetCents += netCents;
        } else {
            bucket.existingOtherGrossCents += tx.amountCents;
            bucket.existingOtherNetCents += netCents;
        }
    }

    // 2. Mapa de ocorrências recorrentes já geradas (evita duplicidade na projeção)
    const generatedRuleOccurrences = new Set<string>();
    for (const tx of existingRecurringGenerated) {
        if (!tx.recurringRuleId) continue;
        const occKey = formatMonthKey(
            tx.transactionDate.getUTCFullYear(),
            tx.transactionDate.getUTCMonth() + 1,
        );
        generatedRuleOccurrences.add(`${tx.recurringRuleId}::${occKey}`);
    }

    // 3. Projeta ocorrências futuras de recorrências ativas (desde -2 meses para cobrir ciclo de cartão)
    const totalEvaluationMonths = monthsCount + 2;

    for (const rule of activeRules) {
        for (let offset = -2; offset < totalEvaluationMonths - 2; offset++) {
            const occPeriod = addMonths(startYear, startMonthNum, offset);
            const occMonthKey = formatMonthKey(occPeriod.year, occPeriod.month);

            // Se já foi gerada para esta competência, já entrou em existingTransactions
            if (generatedRuleOccurrences.has(`${rule.id}::${occMonthKey}`)) {
                continue;
            }

            const occurrenceDate = buildClampedUtcDate(
                occPeriod.year,
                occPeriod.month,
                rule.dayOfMonth,
            );

            if (
                occurrenceDate < rule.startDate ||
                (rule.endDate !== null && occurrenceDate > rule.endDate)
            ) {
                continue;
            }

            let impactPeriod = occPeriod;
            if (
                rule.type === 'EXPENSE' &&
                rule.account.type === 'CREDIT_CARD' &&
                rule.account.closingDay !== null &&
                rule.account.dueDay !== null
            ) {
                impactPeriod = resolveProjectedInvoiceReferenceMonth(
                    occurrenceDate,
                    rule.account.closingDay,
                    rule.account.dueDay,
                );
            }

            const impactKey = formatMonthKey(impactPeriod.year, impactPeriod.month);
            const bucket = bucketMap.get(impactKey);

            if (!bucket) {
                continue;
            }

            if (rule.type === 'INCOME') {
                bucket.incomeProjectedRecurringCents += rule.expectedAmountCents;
            } else if (rule.type === 'EXPENSE') {
                if (rule.costNature === 'FIXED') {
                    bucket.projectedFixedRecurringCents += rule.expectedAmountCents;
                } else if (rule.costNature === 'SUBSCRIPTION') {
                    bucket.projectedSubscriptionRecurringCents += rule.expectedAmountCents;
                } else if (rule.costNature === 'SEASONAL') {
                    bucket.projectedSeasonalRecurringCents += rule.expectedAmountCents;
                } else {
                    bucket.projectedVariableRecurringCents += rule.expectedAmountCents;
                }
            }
        }
    }

    // 4. Monta resposta final com cálculo de folga liberada mês a mês
    let previousMonthEndingGross = freedBeforeStartGross;
    let previousMonthEndingNet = freedBeforeStartNet;

    let totalIncomeCents = 0;
    let totalGrossExpenseCents = 0;
    let totalNetExpenseCents = 0;
    let totalCommittedInstallmentsNetCents = 0;
    let totalFreedByEndingInstallmentsNetCents = 0;

    let lowestBalanceMonth: {
        label: string;
        projectedNetBalanceCents: number;
    } | null = null;

    let highestExpenseMonth: {
        label: string;
        totalNetCents: number;
    } | null = null;

    const months = monthsList.map((item) => {
        const b = bucketMap.get(item.label)!;

        const incomeTotalCents =
            b.incomeConfirmedCents + b.incomeProjectedRecurringCents;

        const projectedRecurringTotalCents =
            b.projectedFixedRecurringCents +
            b.projectedSubscriptionRecurringCents +
            b.projectedVariableRecurringCents +
            b.projectedSeasonalRecurringCents;

        const existingGrossCents =
            b.installmentsGrossCents +
            b.existingRecurringGrossCents +
            b.existingOtherGrossCents;

        const existingNetCents =
            b.installmentsNetCents +
            b.existingRecurringNetCents +
            b.existingOtherNetCents;

        const totalGrossCents = existingGrossCents + projectedRecurringTotalCents;
        const totalNetCents = existingNetCents + projectedRecurringTotalCents;
        const totalReimbursableCents = Math.max(0, totalGrossCents - totalNetCents);

        const projectedNetBalanceCents = incomeTotalCents - totalNetCents;
        const projectedCashBalanceWithoutReimbursementsCents =
            incomeTotalCents - totalGrossCents;

        const freedFromPreviousMonthGrossCents = previousMonthEndingGross;
        const freedFromPreviousMonthNetCents = previousMonthEndingNet;

        // Prepara a folga para o próximo mês com base nas parcelas que terminam neste mês
        const currentEndingGross = b.endingInstallments.reduce(
            (acc, e) => acc + e.finalInstallmentGrossCents,
            0,
        );
        const currentEndingNet = b.endingInstallments.reduce(
            (acc, e) => acc + e.finalInstallmentNetCents,
            0,
        );

        previousMonthEndingGross = currentEndingGross;
        previousMonthEndingNet = currentEndingNet;

        // Acumuladores do resumo do horizonte
        totalIncomeCents += incomeTotalCents;
        totalGrossExpenseCents += totalGrossCents;
        totalNetExpenseCents += totalNetCents;
        totalCommittedInstallmentsNetCents += b.installmentsNetCents;
        totalFreedByEndingInstallmentsNetCents += currentEndingNet;

        if (
            !lowestBalanceMonth ||
            projectedNetBalanceCents < lowestBalanceMonth.projectedNetBalanceCents
        ) {
            lowestBalanceMonth = {
                label: b.label,
                projectedNetBalanceCents,
            };
        }

        if (
            !highestExpenseMonth ||
            totalNetCents > highestExpenseMonth.totalNetCents
        ) {
            highestExpenseMonth = {
                label: b.label,
                totalNetCents,
            };
        }

        return {
            year: b.year,
            month: b.month,
            label: b.label,
            income: {
                confirmedCents: b.incomeConfirmedCents,
                projectedRecurringCents: b.incomeProjectedRecurringCents,
                totalCents: incomeTotalCents,
            },
            expenses: {
                installmentsGrossCents: b.installmentsGrossCents,
                installmentsNetCents: b.installmentsNetCents,
                existingRecurringGrossCents: b.existingRecurringGrossCents,
                existingRecurringNetCents: b.existingRecurringNetCents,
                existingOtherGrossCents: b.existingOtherGrossCents,
                existingOtherNetCents: b.existingOtherNetCents,
                projectedFixedRecurringCents: b.projectedFixedRecurringCents,
                projectedSubscriptionRecurringCents:
                    b.projectedSubscriptionRecurringCents,
                projectedVariableRecurringCents: b.projectedVariableRecurringCents,
                projectedSeasonalRecurringCents: b.projectedSeasonalRecurringCents,
                projectedRecurringTotalCents,
                totalGrossCents,
                totalReimbursableCents,
                totalNetCents,
            },
            projectedNetBalanceCents,
            projectedCashBalanceWithoutReimbursementsCents,
            freedFromPreviousMonthGrossCents,
            freedFromPreviousMonthNetCents,
            endingInstallments: b.endingInstallments.sort(
                (a, c) => c.finalInstallmentNetCents - a.finalInstallmentNetCents,
            ),
        };
    });

    const totalNetBalanceCents = totalIncomeCents - totalNetExpenseCents;

    return {
        startMonth: monthsList[0].label,
        endMonth: lastPeriod.label,
        monthsCount,
        includeVariableRecurring,
        months,
        horizonSummary: {
            totalIncomeCents,
            totalGrossExpenseCents,
            totalNetExpenseCents,
            totalNetBalanceCents,
            averageMonthlyIncomeCents: Math.round(totalIncomeCents / monthsCount),
            averageMonthlyNetExpenseCents: Math.round(
                totalNetExpenseCents / monthsCount,
            ),
            averageMonthlyNetBalanceCents: Math.round(
                totalNetBalanceCents / monthsCount,
            ),
            totalCommittedInstallmentsNetCents,
            totalFreedByEndingInstallmentsNetCents,
            lowestBalanceMonth,
            highestExpenseMonth,
        },
    };
}