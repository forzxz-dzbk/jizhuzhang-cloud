/** Escape SQL LIKE metacharacters before adding the application's own wildcards. */
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** Apply only non-empty, valid user filters to a ledger-scoped query. */
export function applyTransactionFilters(query, filters = {}) {
  if (filters.type) query = query.eq('type', filters.type);
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
  if (filters.accountId) query = query.eq('account_id', filters.accountId);
  if (filters.dateFrom) query = query.gte('occurred_on', filters.dateFrom);
  if (filters.dateTo) query = query.lte('occurred_on', filters.dateTo);
  if (filters.amountMin !== '') {
    const amount = Number(filters.amountMin);
    if (Number.isFinite(amount) && amount >= 0) query = query.gte('amount', amount);
  }
  if (filters.amountMax !== '') {
    const amount = Number(filters.amountMax);
    if (Number.isFinite(amount) && amount >= 0) query = query.lte('amount', amount);
  }
  return query;
}
