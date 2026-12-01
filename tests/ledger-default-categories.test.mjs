import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DEFAULT_CATEGORIES, missingDefaultCategories, visibleQuickEntryCategories } from '../src/ledger-default-categories.mjs';

test('default expense categories cover the quick-entry reference without manual setup', () => {
  const names = DEFAULT_CATEGORIES.expense.map(item => item.name);
  assert.deepEqual(names, ['餐饮','购物','服饰','日用','数码','美妆','护肤','应用软件','住房','交通','娱乐','医疗','通讯','汽车','学习','办公','运动','社交','人情','育儿','宠物','旅行','度假','烟酒','彩票']);
  assert.ok(DEFAULT_CATEGORIES.income.length >= 5);
  assert.ok(DEFAULT_CATEGORIES.expense.every(item => item.icon));
});

test('existing accounts seed only missing defaults and retain custom categories', () => {
  const existing = [{ name: '三餐', flow: 'expense' }, { name: '自定义', flow: 'expense' }];
  const missing = missingDefaultCategories(existing, 'expense');
  assert.ok(!missing.some(item => item.name === '三餐'));
  assert.ok(missing.some(item => item.name === '餐饮'));
  assert.ok(!missing.some(item => item.name === '水电煤'));
  assert.equal(missingDefaultCategories([...existing, ...missing.map(item => ({ ...item, flow: 'expense' }))], 'expense').length, 0);
  assert.equal(missingDefaultCategories(existing, 'income').length, DEFAULT_CATEGORIES.income.length);
});

test('dashboard provides immediate ledger surface, category quick entry, and renamed ledger labels', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /LedgerMonthCard ledgerId=\{active\.id\}/);
  assert.match(home, /className="floating-add"/);
  assert.match(home, /className="category-grid"/);
  assert.match(home, /创建支出账本/);
  assert.match(home, /创建收入账本/);
  assert.match(home, /row\.kind === 'personal' \? '支出' : '收入'/);
});

test('quick entry hides retired defaults but retains custom categories', () => {
  const existing = [
    { id: 'retired', name: '三餐', flow: 'expense' },
    { id: 'current', name: '餐饮', flow: 'expense' },
    { id: 'custom', name: '自定义', flow: 'expense' },
    { id: 'income', name: '工资', flow: 'income' },
  ];
  assert.deepEqual(visibleQuickEntryCategories(existing, 'expense').map(item => item.id), ['current', 'custom']);
  assert.deepEqual(visibleQuickEntryCategories(existing, 'income').map(item => item.id), ['income']);
});

test('quick-entry sheet does not auto-open the keyboard and exposes account identity', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(home, /name="amount"[^>]*autoFocus/i);
  assert.match(home, /当前登录账号：\$\{session\.user\.email/);
  assert.match(home, /visibleQuickEntryCategories\(categories, entryType\)/);
  assert.match(css, /\.quick-entry-sheet\{[^}]*overflow-y:auto/s);
  assert.match(css, /\.category-grid\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css, /\.category-grid\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\);gap:6px 2px/);
  assert.doesNotMatch(home, /quickEntryCloseRef\.current\?\.focus/);
  assert.match(home, /function openQuickEntry\(\)\s*\{\s*\/\/ Blur a previously edited field before mounting the sheet[\s\S]*focused\.blur\(\);[\s\S]*setEntryOpen\(true\)/);
  assert.match(home, /focused\.matches\('input,textarea,select,\[contenteditable="true"\]'\)\) focused\.blur\(\)/);
  assert.match(css, /\.quick-entry-content-form input,\.quick-entry-content-form select\{font-size:16px\}/);
  assert.match(home, /className="quick-entry-content quick-category-content"/);
  assert.match(home, /className="amount-entry-card"/);
  assert.match(home, /className="entry-keypad"/);
});

test('quick-entry can always be dismissed from close, browser back, or Escape', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  assert.match(home, /jizhuzhangQuickEntry/);
  assert.match(home, /addEventListener\('popstate', closeOnBack\)/);
  assert.match(home, /event\.key === 'Escape'/);
  assert.match(home, /onClick=\{closeQuickEntry\}/);
  assert.match(home, /if\(event\.target===event\.currentTarget\)closeQuickEntry\(\)/);
  assert.match(home, /formElement\.reset\(\);setEntryAmount\(''\);setEntryNote\(''\);setCopyPreviousMessage\(''\);closeQuickEntry\(\)/);
  assert.match(home, /aria-label="选择支出"/);
  assert.match(home, /aria-label="选择收入"/);
});

test('iPhone quick-entry keeps close and flow controls outside the scrollable categories', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(home, /quick-entry-content-form[\s\S]*quick-entry-top[\s\S]*quick-entry-content/);
  assert.match(css, /\.quick-entry-content-form\{display:flex;flex:1;flex-direction:column;min-height:0;overflow:hidden\}/);
  assert.match(css, /\.quick-entry-content\{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto/);
  assert.match(css, /\.quick-entry-backdrop\{overflow:hidden;touch-action:none\}/);
  assert.match(css, /\.quick-entry-content>\.category-grid\{width:100%;max-width:100%;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/);
  assert.match(css, /\.quick-entry-sheet:not\(\.edit-transaction-sheet\)\{display:flex;flex-direction:column/);
  assert.match(css, /\.quick-entry-content-form>\.quick-entry-top\{position:relative;top:auto;z-index:12/);
});
