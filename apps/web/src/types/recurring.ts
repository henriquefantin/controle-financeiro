import type { AccountType } from './account';
import type { CategoryType } from './category';
import type { CostNature, TransactionStatus } from './transaction';

export type RecurringRuleType = 'INCOME' | 'EXPENSE';
export type RecurringAlertUrgency = 'OVERDUE' | 'TODAY' | 'UPCOMING';
export type GenerateSkippedReason =
    | 'ALREADY_GENERATED'
    | 'OUT_OF_DATE_RANGE'
    | 'ARCHIVED_ACCOUNT'
    | 'INVOICE_UNAVAILABLE';

export interface RecurringRule {
    id: string;
    accountId: string;
    categoryId: string;
    subcategoryId: string | null;
    merchantId: string | null;
    description: string;
    type: RecurringRuleType;
    costNature: CostNature;
    expectedAmountCents: number;
    isVariableAmount: boolean;
    dayOfMonth: number;
    startDate: string;
    endDate: string | null;
    cancelReminderDate: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    account: {
        id: string;
        name: string;
        type: AccountType;
        isArchived: boolean;
    };
    category: {
        id: string;
        name: string;
        type: CategoryType;
        color: string;
        icon: string | null;
    };
    subcategory: {
        id: string;
        name: string;
    } | null;
    merchant: {
        id: string;
        name: string;
    } | null;
}

export interface RecurringRulesSummary {
    activeCount: number;
    inactiveCount: number;
    monthlyExpectedIncomeCents: number;
    monthlyExpectedExpenseCents: number;
    monthlyExpectedNetCents: number;
}

export interface ListRecurringRulesParams {
    isActive?: boolean;
    type?: RecurringRuleType;
    costNature?: CostNature;
    accountId?: string;
    categoryId?: string;
    isVariableAmount?: boolean;
    search?: string;
}

export interface ListRecurringRulesResponse {
    recurringRules: RecurringRule[];
    summary: RecurringRulesSummary;
}

export interface RecurringAlertItem {
    rule: RecurringRule;
    cancelReminderDate: string;
    daysUntilReminder: number;
    urgency: RecurringAlertUrgency;
}

export interface ListRecurringAlertsParams {
    daysAhead?: number;
    includeOverdue?: boolean;
}

export interface ListRecurringAlertsResponse {
    referenceDate: string;
    daysAhead: number;
    alerts: RecurringAlertItem[];
}

export interface RecurringRuleResponse {
    recurringRule: RecurringRule;
}

export interface CreateRecurringRulePayload {
    accountId: string;
    categoryId: string;
    subcategoryId?: string | null;
    merchantId?: string | null;
    description: string;
    type: RecurringRuleType;
    costNature?: CostNature;
    expectedAmountCents: number;
    isVariableAmount?: boolean;
    dayOfMonth: number;
    startDate: string;
    endDate?: string | null;
    cancelReminderDate?: string | null;
    isActive?: boolean;
}

export interface UpdateRecurringRulePayload {
    accountId?: string;
    categoryId?: string;
    subcategoryId?: string | null;
    merchantId?: string | null;
    description?: string;
    costNature?: CostNature;
    expectedAmountCents?: number;
    isVariableAmount?: boolean;
    dayOfMonth?: number;
    startDate?: string;
    endDate?: string | null;
    cancelReminderDate?: string | null;
}

export interface UpdateRecurringRuleStatusPayload {
    isActive: boolean;
}

export interface GenerateRecurringPayload {
    month: string; // YYYY-MM
    ruleIds?: string[];
}

export interface GeneratedRecurringTransaction {
    id: string;
    recurringRuleId: string | null;
    description: string;
    type: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'INVOICE_PAYMENT';
    costNature: CostNature | null;
    amountCents: number;
    transactionDate: string;
    dueDate: string;
    status: TransactionStatus;
    invoiceId: string | null;
    notes: string | null;
}

export interface SkippedRecurringRule {
    ruleId: string;
    description: string;
    reason: GenerateSkippedReason;
    message: string;
}

export interface GenerateRecurringResponse {
    month: string;
    summary: {
        evaluatedCount: number;
        createdCount: number;
        skippedCount: number;
    };
    created: GeneratedRecurringTransaction[];
    skipped: SkippedRecurringRule[];
}