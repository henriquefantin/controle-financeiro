export type ReimbursementStatus = 'PENDING' | 'RECEIVED';

export type InstallmentSplitMode = 'FULL' | 'FIXED_AMOUNT' | 'PERCENTAGE';

export type InstallmentSplitScope = 'pending' | 'all';

export interface SplitTransactionRef {
    id: string;
    description: string;
    amountCents: number;
    transactionDate: string;
    dueDate: string;
    status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';
    installmentNumber: number | null;
    totalInstallments: number | null;
    installmentGroupId: string | null;
    invoiceId: string | null;
    account?: {
        id: string;
        name: string;
        type: string;
    } | null;
    category?: {
        id: string;
        name: string;
        color: string;
    } | null;
    subcategory?: {
        id: string;
        name: string;
    } | null;
}

export interface SplitItem {
    id: string;
    transactionId: string;
    personName: string;
    amountCents: number;
    isReimbursable: boolean;
    reimbursementStatus: ReimbursementStatus;
    receivedAt: string | null;
    createdAt: string;
    updatedAt: string;
    transaction: SplitTransactionRef;
}

export interface SplitsSummary {
    totalCount?: number;
    splitsCount?: number;
    totalSplitAmountCents?: number;
    totalAmountCents?: number;
    reimbursableTotalCents?: number;
    totalReimbursableCents?: number;
    nonReimbursableTotalCents?: number;
    nonReimbursableCents?: number;
    pendingReimbursementCents: number;
    receivedReimbursementCents: number;
}

export interface SplitPersonSummary {
    personName: string;
    splitsCount?: number;
    count?: number;
    totalAmountCents?: number;
    totalSplitAmountCents?: number;
    reimbursableTotalCents?: number;
    nonReimbursableCents?: number;
    pendingReimbursementCents: number;
    receivedReimbursementCents: number;
}

export interface SplitsPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface ListSplitsParams {
    month?: string;
    personName?: string;
    reimbursementStatus?: ReimbursementStatus;
    isReimbursable?: boolean;
    invoiceId?: string;
    installmentGroupId?: string;
    page?: number;
    limit?: number;
}

export interface ListSplitsResponse {
    splits: SplitItem[];
    pagination: SplitsPagination;
    summary: SplitsSummary;
    byPerson: SplitPersonSummary[];
}

export interface SplitResponse {
    split: SplitItem;
}

export interface CreateSplitPayload {
    transactionId: string;
    personName: string;
    amountCents: number;
    isReimbursable: boolean;
    reimbursementStatus?: ReimbursementStatus;
    receivedAt?: string;
}

export interface CreateInstallmentGroupSplitsPayload {
    personName: string;
    mode: InstallmentSplitMode;
    scope: InstallmentSplitScope;
    isReimbursable: boolean;
    amountCents?: number;
    percentage?: number;
}

export interface CreateInstallmentGroupSplitsResponse {
    installmentGroupId?: string;
    createdCount: number;
    totalSplitAmountCents: number;
    splits: SplitItem[];
}

export interface UpdateSplitPayload {
    personName?: string;
    amountCents?: number;
    isReimbursable?: boolean;
}

export interface UpdateSplitStatusPayload {
    reimbursementStatus: ReimbursementStatus;
    receivedAt?: string;
}

export interface EligibleExpenseTransaction {
    id: string;
    description: string;
    amountCents: number;
    transactionDate: string;
    dueDate: string;
    status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';
    installmentNumber: number | null;
    totalInstallments: number | null;
    installmentGroupId: string | null;
    account?: {
        id: string;
        name: string;
        type: string;
    } | null;
}

export interface InstallmentGroupOption {
    groupId: string;
    description: string;
    totalInstallments: number;
    accountName: string;
    sampleAmountCents: number;
}