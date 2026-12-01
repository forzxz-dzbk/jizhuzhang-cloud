import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPreviousTransactionDraft } from '../src/transaction-copy.mjs';

test('copy draft carries the last ordinary transaction and falls back from archived options', () => {
  const accounts = [{ id: 'wallet' }, { id: 'bank' }];
  const categories = [{ id: 'food', flow: 'expense', name: '餐饮' }, { id: 'salary', flow: 'income', name: '工资' }];
  assert.deepEqual(buildPreviousTransactionDraft({ type: 'expense', amount: '12.5', note: '午饭', account_id: 'bank', category_id: 'food' }, accounts, categories), {
    type: 'expense', amount: '12.50', note: '午饭', accountId: 'bank', categoryId: 'food',
  });
  assert.deepEqual(buildPreviousTransactionDraft({ type: 'income', amount: 8500, note: null, account_id: 'archived', category_id: 'removed' }, accounts, categories), {
    type: 'income', amount: '8500.00', note: '', accountId: 'wallet', categoryId: 'salary',
  });
});

test('copy draft rejects non-cashflow types and invalid amounts', () => {
  assert.throws(() => buildPreviousTransactionDraft({ type: 'transfer', amount: 8, account_id: 'a' }, [], []), /仅支持复制/);
  assert.throws(() => buildPreviousTransactionDraft({ type: 'expense', amount: 0, account_id: 'a' }, [], []), /金额无效/);
});

test('copy previous button is ledger-scoped and excludes transfer and refund', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /\.eq\('ledger_id',ledgerId\)\.in\('type',\['income','expense'\]\)\s*\.order\('created_at',\{ascending:false\}\)\.limit\(1\)\.maybeSingle\(\)/);
  assert.match(home, /复制上一笔/);
  assert.match(home, /读取最近流水失败/);
  assert.match(home, /核对后再保存/);
});
