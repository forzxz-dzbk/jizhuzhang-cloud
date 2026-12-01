export type CopyableFlow = 'income' | 'expense';
export type CopyableTransaction = { type: CopyableFlow; amount: number | string; note?: string | null; account_id: string; category_id: string | null };
export type CopyAccount = { id: string };
export type CopyCategory = { id: string; flow: CopyableFlow; name: string };
export function buildPreviousTransactionDraft(row: CopyableTransaction, accounts: CopyAccount[], categories: CopyCategory[]): { type: CopyableFlow; amount: string; note: string; accountId: string; categoryId: string };
