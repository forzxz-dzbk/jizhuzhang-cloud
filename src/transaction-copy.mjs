import { visibleQuickEntryCategories } from './ledger-default-categories.mjs';

export function buildPreviousTransactionDraft(row, accounts, categories) {
  if (!row || !['income', 'expense'].includes(row.type)) throw new Error('仅支持复制普通收入或支出。');
  const amount = Number(row.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('最近流水金额无效，无法复制。');
  const flow = row.type;
  const visibleCategories = visibleQuickEntryCategories(categories, flow);
  const categoryId = visibleCategories.some(item => item.id === row.category_id)
    ? row.category_id
    : visibleCategories[0]?.id ?? '';
  const accountId = accounts.some(item => item.id === row.account_id) ? row.account_id : accounts[0]?.id ?? '';
  return {
    type: flow,
    amount: amount.toFixed(2),
    note: typeof row.note === 'string' ? row.note : '',
    accountId,
    categoryId,
  };
}
