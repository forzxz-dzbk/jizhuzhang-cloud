import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { applyTransactionFilters, escapeLikePattern } from '../src/transaction-search.mjs';

test('transaction search escapes LIKE wildcards and queries the complete remote ledger by pages', async () => {
  assert.equal(escapeLikePattern('meal_50%\\cash'), 'meal\\_50\\%\\\\cash');
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /request\.ilike\('note',`%\$\{escapeLikePattern\(filter\)\}%`\)/);
  assert.match(home, /request\.range\(start,start\+TRANSACTION_PAGE_SIZE\)/);
  assert.match(home, /rows\.length>TRANSACTION_PAGE_SIZE/);
  assert.match(home, /transactionRequest\.current/);
  assert.match(home, /const isCurrent=\(\)=>requestVersion===transactionRequest\.current&&selectedLedgerRef\.current===ledgerId/);
  assert.match(home, /if\(!isCurrent\(\)\)return;/);
  assert.match(home, /正在加载云端流水/);
  assert.match(home, /搜索备注/);
  assert.match(home, /setTransactionPage\(page=>page\+1\)/);
  assert.match(home, /没有找到匹配条件的流水/);
  assert.match(home, /account_id,transfer_account_id,category_id,business_order_id,refund_order_id,cost_order_id/);
  assert.match(home, /转出：\$\{account\(row\.account_id\)\}/);
  assert.match(home, /已归档分类/);
  assert.match(home, /订单：\$\{order\.title \|\| '未填写订单名称'\}/);
});

test('ledger changes and failed reads cannot leave stale transactions or options selectable', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /const transactionScope = useRef\(''\)/);
  assert.match(home, /if\(transactionScope\.current!==scope\)\{transactionScope\.current=scope;setTransactions\(\[\]\);setHasMoreTransactions\(false\)/);
  assert.match(home, /if\(queryError\)\{setTransactions\(\[\]\);setHasMoreTransactions\(false\);setError/);
  assert.match(home, /const optionsRequest = useRef\(0\)/);
  assert.match(home, /const isCurrent=\(\)=>requestVersion===optionsRequest\.current/);
  assert.match(home, /if\(selectedLedgerRef\.current!==ledgerId\)return;/);
  assert.match(home, /selectedLedgerRef\.current===ledgerId/);
  assert.match(home, /if\(!isCurrent\(\)\)return;/);
  assert.match(home, /clearOptions\(\);setOptionsError\(message\);setError\(message\)/);
  assert.match(home, /function selectLedger\(ledgerId: string\)[\s\S]*transactionRequest\.current\+\+;optionsRequest\.current\+\+;transactionScope\.current='';/);
  assert.match(home, /setTransactionSearch\(''\);setSearchQuery\(''\)/);
  assert.match(home, /disabled=\{busy\|\|optionsLoading\|\|!!optionsError/);
});

test('transaction filter builder applies exact ledger-independent dimensions and ignores invalid numbers', () => {
  const calls = [];
  const query = Object.fromEntries(['eq','gte','lte'].map(method => [method, (...args) => { calls.push([method,...args]); return query; }]));
  const result = applyTransactionFilters(query, {
    type: 'expense', categoryId: 'category-1', accountId: 'account-1',
    dateFrom: '2026-01-01', dateTo: '2026-01-31', amountMin: '12.50', amountMax: '99',
  });
  assert.equal(result, query);
  assert.deepEqual(calls, [
    ['eq','type','expense'], ['eq','category_id','category-1'], ['eq','account_id','account-1'],
    ['gte','occurred_on','2026-01-01'], ['lte','occurred_on','2026-01-31'], ['gte','amount',12.5], ['lte','amount',99],
  ]);
  calls.length = 0;
  applyTransactionFilters(query, { type:'', categoryId:'', accountId:'', dateFrom:'', dateTo:'', amountMin:'bad', amountMax:'-1' });
  assert.deepEqual(calls, []);
});

test('ledger transaction UI exposes date, amount, type, category and account filters and resets pagination', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /request=applyTransactionFilters\(request,filters\)/);
  assert.match(home, /JSON\.stringify\(filters\)/);
  assert.match(home, /aria-label="筛选开始日期"/);
  assert.match(home, /aria-label="筛选结束日期"/);
  assert.match(home, /aria-label="最低金额"/);
  assert.match(home, /aria-label="最高金额"/);
  assert.match(home, /aria-label="按类型筛选"/);
  assert.match(home, /aria-label="按分类筛选"/);
  assert.match(home, /aria-label="按账户筛选"/);
  assert.match(home, /function updateTransactionFilter[\s\S]*setTransactionPage\(0\)/);
  assert.match(home, /没有找到匹配条件的流水/);
});
