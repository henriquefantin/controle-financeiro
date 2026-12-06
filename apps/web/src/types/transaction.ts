import type { AccountType } from './account';
import type { CategoryType } from './category';

export type TransactionType =
    | 'INCOME'
    | 'EXPENSE'
    | 'TRANSFER'
    | 'INVOICE_PAYMENT';

export type EditableTransactionType = 'INCOME' | 'EXPENSE';

export type TransactionStatus = 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';

export type CostNature = 'FIXED' | 'VARIABLE' | 'SUBSCRIPTION' | 'SEASONAL';

export type InvoiceStatus = 'OPEN' | 'CLOSED' | 'PAID';

export interface Transaction {
    id: string;
    description: string;
    type: TransactionType;
    costNature: CostNature | null;
    amountCents: number;
    installmentNumber: number | null;
    totalInstallments: number | null;
    transactionDate: string;
    dueDate: string;
    paidAt: string | null;
    status: TransactionStatus;
    notes: string | null;
    accountId: string;
    categoryId: string | null;
    subcategoryId: string | null;
    merchantId: string | null;
    invoiceId: string | null;
    installmentGroupId: string | null;
    createdAt: string;
    updatedAt: string;
    account: {
        id: string;
        name: string;
        type: AccountType;
    };
    category: {
        id: string;
        name: string;
        type: CategoryType;
        color: string;
        icon: string | null;
    } | null;
    subcategory: {
        id: string;
        name: string;
    } | null;
    merchant: {
        id: string;
        name: string;
    } | null;
    invoice: {
        id: string;
        referenceYear: number;
        referenceMonth: number;
        closingDate: string;
        dueDate: string;
        status: InvoiceStatus;
    } | null;
}

export interface TransactionsPagination {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface TransactionsSummary {
    totalIncomeCents: number;
    totalExpenseCents: number;
    balanceCents: number;
}

export interface ListTransactionsParams {
    month?: string;
    startDate?: string;
    endDate?: string;
    type?: TransactionType;
    status?: TransactionStatus;
    costNature?: CostNature;
    accountId?: string;
    categoryId?: string;
    subcategoryId?: string;
    merchantId?: string;
    invoiceId?: string;
    installmentGroupId?: string;
    search?: string;
    page?: number;
    pageSize?: number;
}

export interface ListTransactionsResponse {
    transactions: Transaction[];
    pagination: TransactionsPagination;
    summary: TransactionsSummary;
}

export interface InstallmentGroupBase {
    id: string;
    description: string;
    totalAmountCents: number;
    totalInstallments: number;
    purchaseDate: string;
    createdAt: string;
}

export interface InstallmentGroupDetail extends InstallmentGroupBase {
    paidCount: number;
    pendingCount: number;
}

export interface CreateTransactionPayload {
    accountId: string;
    categoryId: string;
    subcategoryId?: string | null;
    merchantId?: string | null;
    description: string;
    type: EditableTransactionType;
    costNature?: CostNature | null;
    amountCents: number;
    totalInstallments?: number;
    transactionDate: string;
    dueDate?: string;
    status?: 'PENDING' | 'PAID';
    paidAt?: string | null;
    notes?: string | null;
}

export interface CreateTransactionResponse {
    installmentGroup: InstallmentGroupBase | null;
    transactions: Transaction[];
}

export interface UpdateTransactionPayload {
    accountId?: string;
    categoryId?: string;
    subcategoryId?: string | null;
    merchantId?: string | null;
    description?: string;
    costNature?: CostNature | null;
    amountCents?: number;
    transactionDate?: string;
    dueDate?: string;
    notes?: string | null;
}

export interface UpdateTransactionStatusPayload {
    status: TransactionStatus;
    paidAt?: string | null;
}

export interface TransactionResponse {
    transaction: Transaction;
}

export interface InstallmentGroupDetailResponse {
    installmentGroup: InstallmentGroupDetail;
    transactions: Transaction[];
}

export interface UpdateInstallmentGroupPayload {
    description?: string;
    categoryId?: string;
    subcategoryId?: string | null;
    merchantId?: string | null;
    costNature?: CostNature;
    pendingInstallmentAmountCents?: number;
    notes?: string | null;
}

export interface DeleteInstallmentGroupResponse {
    message: string;
    deletedCount: number;
    preservedPaidCount: number;
}