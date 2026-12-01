export type BudgetRecord = { id: string; category_id: string | null; limit_amount: number | string };
export type ExpenseRecord = { category_id: string | null; amount: number | string };
export function monthDateRange(month: string): { from: string; toExclusive: string };
export function summarizeBudgetUsage<T extends BudgetRecord>(budgets: T[], expenses: ExpenseRecord[]): Array<T & { limitCents: number; spentCents: number; remainingCents: number; percent: number }>;
