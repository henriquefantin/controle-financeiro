export type BudgetStatus = 'ON_TRACK' | 'WARNING' | 'EXCEEDED';

export interface BudgetCategoryRef {
    id: string;
    name: string;
    color: string;
    icon: string | null;
}

export interface BudgetSubcategoryRef {
    id: string;
    name: string;
}

export interface BudgetSubcategoryBreakdownItem {
    subcategoryId: string | null;
    subcategoryName: string;
    grossSpentCents: number;
    reimbursableCents: number;
    actualAmountCents: number;
    transactionsCount: number;
}

export interface BudgetItem {
    id: string;
    referenceYear: number;
    referenceMonth: number;
    categoryId: string;
    subcategoryId: string | null;
    plannedAmountCents: number;
    grossSpentCents: number;
    reimbursableCents: number;
    actualAmountCents: number;
    remainingAmountCents: number;
    exceededAmountCents: number;
    usagePercent: number;
    status: BudgetStatus;
    transactionsCount: number;
    category: BudgetCategoryRef;
    subcategory: BudgetSubcategoryRef | null;
    subcategoryBreakdown: BudgetSubcategoryBreakdownItem[];
    createdAt: string;
    updatedAt: string;
}

export interface BudgetsSummary {
    budgetsCount: number;
    totalPlannedCents: number;
    totalGrossSpentCents: number;
    totalReimbursableCents: number;
    totalActualCents: number;
    totalRemainingCents: number;
    overallUsagePercent: number;
    onTrackCount: number;
    warningCount: number;
    exceededCount: number;
}

export interface ListBudgetsParams {
    year?: number;
    month?: number;
    categoryId?: string;
}

export interface ListBudgetsResponse {
    referenceYear: number;
    referenceMonth: number;
    budgets: BudgetItem[];
    summary: BudgetsSummary;
}

export interface UpsertBudgetPayload {
    referenceYear: number;
    referenceMonth: number;
    categoryId: string;
    subcategoryId?: string | null;
    plannedAmountCents: number;
}

export interface UpsertBudgetResponse {
    created: boolean;
    budget: BudgetItem;
}

export interface CopyBudgetsMonthPayload {
    sourceYear: number;
    sourceMonth: number;
    targetYear: number;
    targetMonth: number;
    overwrite?: boolean;
}

export interface CopyBudgetsMonthResponse {
    source: string;
    target: string;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
}