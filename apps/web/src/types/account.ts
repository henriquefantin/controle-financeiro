export type AccountType = 'CHECKING' | 'CASH' | 'CREDIT_CARD' | 'SAVINGS';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  closingDay: number | null;
  dueDay: number | null;
  creditLimitCents: number | null;
  initialBalanceCents: number;
  isArchived: boolean;
}

export interface ListAccountsResponse {
  accounts: Account[];
}

export interface AccountResponse {
  account: Account;
}

export interface CreateAccountPayload {
  name: string;
  type: AccountType;
  closingDay?: number | null;
  dueDay?: number | null;
  creditLimitCents?: number | null;
  initialBalanceCents?: number;
}

export interface UpdateAccountPayload {
  name?: string;
  closingDay?: number | null;
  dueDay?: number | null;
  creditLimitCents?: number | null;
  initialBalanceCents?: number;
}