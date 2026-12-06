import type { AccountType } from '@/types/account';
import type {
    CostNature,
    TransactionStatus,
    TransactionType,
} from '@/types/transaction';

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
    INCOME: 'Receita',
    EXPENSE: 'Despesa',
    TRANSFER: 'Transferência',
    INVOICE_PAYMENT: 'Pag. de Fatura',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
    PENDING: 'Pendente',
    PAID: 'Pago',
    OVERDUE: 'Atrasado',
    CANCELLED: 'Cancelado',
};

export const COST_NATURE_LABELS: Record<CostNature, string> = {
    FIXED: 'Fixo',
    VARIABLE: 'Variável',
    SUBSCRIPTION: 'Assinatura',
    SEASONAL: 'Sazonal',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
    CHECKING: 'Conta Corrente',
    CASH: 'Dinheiro',
    CREDIT_CARD: 'Cartão de Crédito',
    SAVINGS: 'Poupança',
};