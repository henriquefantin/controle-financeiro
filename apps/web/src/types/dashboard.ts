export interface DashboardSummaryKpis {
    totalIncomeCents: number;
    grossExpenseCents: number;
    reimbursableExpenseCents: number;
    netExpenseCents: number;
    netBalanceCents: number;
    savingsRatePercent: number | null;
    paidExpenseGrossCents: number;
    pendingExpenseGrossCents: number;
    reimbursementsPendingCents: number;
    reimbursementsReceivedCents: number;
}

export interface DashboardCashFlow {
    receivedIncomeCents: number;
    pendingIncomeCents: number;
    directExpensesPaidCents: number;
    directExpensesPendingCents: number;
    invoicesGrossTotalCents: number;
    invoicesPaidCents: number;
    invoicesRemainingCents: number;
    projectedCashOutflowCents: number;
    projectedCashBalanceWithoutReimbursementsCents: number;
    projectedCashBalanceWithReimbursementsCents: number;
}

export interface DashboardComparisonWithPreviousMonth {
    previousMonth: string;
    previousIncomeCents: number;
    incomeDiffCents: number;
    incomeDiffPercent: number | null;
    previousNetExpenseCents: number;
    netExpenseDiffCents: number;
    netExpenseDiffPercent: number | null;
}

export interface DashboardSubcategoryItem {
    subcategoryId: string | null;
    name: string;
    grossAmountCents: number;
    reimbursableAmountCents: number;
    netAmountCents: number;
    sharePercent: number;
    transactionsCount: number;
}

export interface DashboardCategoryItem {
    categoryId: string;
    name: string;
    color: string;
    icon: string | null;
    grossAmountCents: number;
    reimbursableAmountCents: number;
    netAmountCents: number;
    sharePercent: number;
    transactionsCount: number;
    subcategories: DashboardSubcategoryItem[];
}

export interface DashboardCostNatureItem {
    costNature: 'FIXED' | 'VARIABLE' | 'SUBSCRIPTION' | 'SEASONAL';
    grossAmountCents: number;
    reimbursableAmountCents: number;
    netAmountCents: number;
    sharePercent: number;
    transactionsCount: number;
}

export type BudgetStatus = 'ON_TRACK' | 'WARNING' | 'EXCEEDED';

export interface DashboardBudgetAlertItem {
    id: string;
    categoryName: string;
    subcategoryName: string | null;
    plannedAmountCents: number;
    actualAmountCents: number;
    exceededAmountCents: number;
    usagePercent: number;
    status: BudgetStatus;
}

export interface DashboardBudgetsOverview {
    budgetsCount: number;
    totalPlannedCents: number;
    totalActualCents: number;
    totalRemainingCents: number;
    overallUsagePercent: number;
    onTrackCount: number;
    warningCount: number;
    exceededCount: number;
    topAlerts: DashboardBudgetAlertItem[];
}

export interface DashboardCancelReminder {
    ruleId: string;
    description: string;
    expectedAmountCents: number;
    cancelReminderDate: string;
    daysUntilReminder: number;
    urgency: 'OVERDUE' | 'TODAY' | 'UPCOMING' | string;
}

export interface DashboardAlerts {
    overdueTransactionsCount: number;
    overdueTransactionsAmountCents: number;
    pendingReimbursementsMonthCents: number;
    pendingReimbursementsAllTimeCents: number;
    upcomingCancelRemindersCount: number;
    cancelReminders: DashboardCancelReminder[];
}

export interface DashboardSummaryResponse {
    referenceYear: number;
    referenceMonth: number;
    month: string;
    kpis: DashboardSummaryKpis;
    cashFlow: DashboardCashFlow;
    comparisonWithPreviousMonth: DashboardComparisonWithPreviousMonth;
    byCategory: DashboardCategoryItem[];
    byCostNature: DashboardCostNatureItem[];
    invoices: unknown[];
    budgetsOverview: DashboardBudgetsOverview;
    alerts: DashboardAlerts;
}

export interface ForecastEndingInstallment {
    installmentGroupId?: string;
    description: string;
    totalInstallments?: number;
    amountGrossCents?: number;
    amountNetCents?: number;
    grossAmountCents?: number;
    netAmountCents?: number;
}

export interface ForecastMonthItem {
    year: number;
    month: number;
    label: string; // "YYYY-MM"
    income: {
        confirmedCents: number;
        projectedRecurringCents: number;
        totalCents: number;
    };
    expenses: {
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
        projectedRecurringTotalCents: number;
        totalGrossCents: number;
        totalReimbursableCents: number;
        totalNetCents: number;
    };
    projectedNetBalanceCents: number;
    projectedCashBalanceWithoutReimbursementsCents: number;
    freedFromPreviousMonthGrossCents: number;
    freedFromPreviousMonthNetCents: number;
    endingInstallments: ForecastEndingInstallment[];
}

export interface DashboardForecastResponse {
    startMonth: string;
    endMonth: string;
    monthsCount: number;
    includeVariableRecurring: boolean;
    months: ForecastMonthItem[];
    horizonSummary: {
        totalIncomeCents: number;
        totalGrossExpenseCents: number;
        totalNetExpenseCents: number;
        totalNetBalanceCents: number;
        averageMonthlyIncomeCents: number;
        averageMonthlyNetExpenseCents: number;
        averageMonthlyNetBalanceCents: number;
        totalCommittedInstallmentsNetCents: number;
        totalFreedByEndingInstallmentsNetCents: number;
        lowestBalanceMonth: {
            label: string;
            projectedNetBalanceCents: number;
        } | null;
        highestExpenseMonth: {
            label: string;
            totalNetCents: number;
        } | null;
    };
}

export interface DashboardForecastParams {
    months?: number;
    startMonth: string;
    includeVariableRecurring?: boolean;
}