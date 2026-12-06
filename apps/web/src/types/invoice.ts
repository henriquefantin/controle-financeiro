import type { AccountType } from './account';
import type { CostNature, TransactionStatus } from './transaction';

export type InvoiceStatus = 'OPEN' | 'CLOSED' | 'PAID';
export type ManualInvoiceStatus = 'OPEN' | 'CLOSED';
export type ReimbursementStatus = 'PENDING' | 'RECEIVED';

export interface InvoiceAccount {
    id: string;
    name: string;
    closingDay: number | null;
    dueDay: number | null;
    creditLimitCents: number | null;
}

export interface InvoiceSummaryTotals {
    grossTotalCents: number;
    reimbursableTotalCents: number;
    netTotalCents: number;
    paidAmountCents: number;
    remainingAmountCents: number;
    expensesCount: number;
    paymentsCount: number;
}

export interface InvoiceListItem {
    id: string;
    accountId: string;
    referenceYear: number;
    referenceMonth: number;
    closingDate: string;
    dueDate: string;
    status: InvoiceStatus;
    account: InvoiceAccount;
    summary: InvoiceSummaryTotals;
    createdAt: string;
    updatedAt: string;
}

export interface InvoiceSplitItem {
    id: string;
    personName: string;
    amountCents: number;
    isReimbursable: boolean;
    reimbursementStatus: ReimbursementStatus;
    receivedAt: string | null;
}

export interface InvoiceExpenseItem {
    id: string;
    description: string;
    costNature: CostNature | null;
    amountCents: number;
    reimbursableAmountCents: number;
    netAmountCents: number;
    installmentNumber: number | null;
    totalInstallments: number | null;
    installmentGroupId: string | null;
    transactionDate: string;
    dueDate: string;
    paidAt: string | null;
    status: TransactionStatus;
    notes: string | null;
    category: {
        id: string;
        name: string;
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
    splits: InvoiceSplitItem[];
}

export interface InvoicePaymentItem {
    id: string;
    description: string;
    amountCents: number;
    transactionDate: string;
    dueDate: string;
    paidAt: string | null;
    status: TransactionStatus;
    notes: string | null;
    account: {
        id: string;
        name: string;
        type: AccountType;
    };
}

export interface InvoiceDetail extends InvoiceListItem {
    expenses: InvoiceExpenseItem[];
    payments: InvoicePaymentItem[];
}

export interface ListInvoicesParams {
    accountId?: string;
    year?: number;
    month?: number;
    status?: InvoiceStatus;
}

export interface InvoicesTotals {
    grossTotalCents: number;
    reimbursableTotalCents: number;
    netTotalCents: number;
    paidAmountCents: number;
    remainingAmountCents: number;
}

export interface ListInvoicesResponse {
    invoices: InvoiceListItem[];
    totals: InvoicesTotals;
}

export interface InvoiceDetailResponse {
    invoice: InvoiceDetail;
}

export interface InvoiceItemResponse {
    invoice: InvoiceListItem;
}

export interface UpdateInvoiceStatusPayload {
    status: ManualInvoiceStatus;
}

export interface PayInvoicePayload {
    paymentAccountId: string;
    amountCents?: number;
    paymentDate?: string;
    notes?: string | null;
}

export interface PayInvoiceResponse {
    payment: InvoicePaymentItem;
    invoice: InvoiceDetail;
}

export interface ReverseInvoicePaymentResponse {
    message: string;
    invoice: InvoiceDetail;
}