function cents(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number >= 1_000_000_000_000) throw new Error('金额无效。');
  const scaled = number * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-7) throw new Error('金额最多保留两位小数。');
  return Math.round(scaled);
}

export function monthDateRange(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('请选择有效月份。');
  const [year, monthNumber] = month.split('-').map(Number);
  const nextMonth = new Date(Date.UTC(year, monthNumber, 1));
  return { from: `${month}-01`, toExclusive: nextMonth.toISOString().slice(0, 10) };
}

export function summarizeBudgetUsage(budgets, expenses) {
  const rows = expenses.map(row => ({
    categoryId: row.category_id,
    cents: Math.round(Number(row.amount) * 100),
  }));
  const totalSpent = rows.reduce((sum, row) => sum + row.cents, 0);
  return budgets.map(budget => {
    const limitCents = cents(budget.limit_amount);
    const spentCents = budget.category_id === null
      ? totalSpent
      : rows.reduce((sum, row) => sum + (row.categoryId === budget.category_id ? row.cents : 0), 0);
    return {
      ...budget,
      limitCents,
      spentCents,
      remainingCents: limitCents - spentCents,
      percent: Math.floor(spentCents / limitCents * 100),
    };
  });
}
