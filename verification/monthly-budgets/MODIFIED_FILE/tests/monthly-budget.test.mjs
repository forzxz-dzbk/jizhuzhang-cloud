import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { monthDateRange, summarizeBudgetUsage } from '../src/monthly-budget.mjs';

test('monthly budget date range handles leap February and year rollover in calendar dates', () => {
  assert.deepEqual(monthDateRange('2024-02'), { from: '2024-02-01', toExclusive: '2024-03-01' });
  assert.deepEqual(monthDateRange('2026-12'), { from: '2026-12-01', toExclusive: '2027-01-01' });
  assert.throws(() => monthDateRange('2026-13'), /有效月份/);
  assert.throws(() => monthDateRange('2026-2'), /有效月份/);
});

test('budget usage calculates total and category expenses in integer cents, including overspend', () => {
  const budgets = [
    { id: 'total', category_id: null, limit_amount: '100.00' },
    { id: 'food', category_id: 'food-id', limit_amount: 20 },
    { id: 'transport', category_id: 'transport-id', limit_amount: 50 },
  ];
  const expenses = [
    { category_id: 'food-id', amount: '12.34' },
    { category_id: 'food-id', amount: 7.66 },
    { category_id: 'transport-id', amount: 53.01 },
  ];
  const rows = summarizeBudgetUsage(budgets, expenses);
  assert.deepEqual(rows.map(({ spentCents, remainingCents, percent }) => ({ spentCents, remainingCents, percent })), [
    { spentCents: 7301, remainingCents: 2699, percent: 73 },
    { spentCents: 2000, remainingCents: 0, percent: 100 },
    { spentCents: 5301, remainingCents: -301, percent: 106 },
  ]);
});

test('monthly budget UI reads actual expense rows only and never mutates transactions', async () => {
  const component = await readFile(new URL('../src/MonthlyBudgets.tsx', import.meta.url), 'utf8');
  assert.match(component, /\.eq\('ledger_id', ledgerId\)\.eq\('type', 'expense'\)/);
  assert.match(component, /\.gte\('occurred_on', from\)\.lt\('occurred_on', toExclusive\)/);
  assert.match(component, /\.gt\('id', afterId\)\.order\('id'\)\.range\(0, PAGE_SIZE - 1\)/);
  assert.match(component, /\.from\('monthly_budgets'\)\.insert/);
  assert.match(component, /\.from\('monthly_budgets'\)\.update/);
  assert.match(component, /\.from\('monthly_budgets'\)\.delete/);
  assert.doesNotMatch(component, /\.from\('transactions'\)\s*\.(insert|update|delete|upsert)/);
  assert.match(component, /\.on\('postgres_changes'.*table: 'monthly_budgets'/);
  assert.match(component, /\.on\('postgres_changes'.*table: 'transactions'/);
});
