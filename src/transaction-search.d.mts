export function escapeLikePattern(value: string): string;
export type TransactionSearchFilters = {
  type?: string;
  categoryId?: string;
  accountId?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: string;
  amountMax?: string;
};
export function applyTransactionFilters<T>(query: T, filters?: TransactionSearchFilters): T;
