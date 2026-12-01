import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { formatQuickAmountDisplay, pressQuickAmountKey } from '../src/quick-entry-amount.mjs';

test('quick amount keypad accepts decimal cents and blocks extra precision', () => {
  let amount = '';
  for (const key of ['1', '2', '.', '3', '4', '5']) amount = pressQuickAmountKey(amount, key);
  assert.equal(amount, '12.34');
  assert.equal(pressQuickAmountKey(amount, '.'), '12.34');
  assert.equal(pressQuickAmountKey(amount, '00'), '12.34');
});

test('quick amount keypad supports empty decimal, zeroes, backspace, and clear', () => {
  assert.equal(pressQuickAmountKey('', '.'), '0.');
  assert.equal(pressQuickAmountKey('', '00'), '00');
  assert.equal(pressQuickAmountKey('0', '7'), '7');
  assert.equal(pressQuickAmountKey('7.5', 'backspace'), '7.');
  assert.equal(pressQuickAmountKey('7.5', 'clear'), '');
});

test('amount display groups thousands and presents cents cleanly', () => {
  assert.equal(formatQuickAmountDisplay(''), '0.00');
  assert.equal(formatQuickAmountDisplay('00123.5'), '123.50');
  assert.equal(formatQuickAmountDisplay('1000000'), '1,000,000.00');
  assert.equal(formatQuickAmountDisplay('12.'), '12.');
});

test('quick entry keeps account-scoped saving while grouping amount, Beijing time and note', async () => {
  const home = await readFile(new URL('../src/LedgerHome.tsx', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(home, /<input type="hidden" name="amount" value=\{entryAmount\}\/>/);
  assert.match(home, /className="amount-entry-card" aria-label="金额和北京时间"/);
  assert.match(home, /className="entry-time-chip"[\s\S]*formatShanghaiTimestamp/);
  assert.match(home, /name="note" maxLength=\{500\} placeholder="点击填写备注"/);
  assert.match(home, /className="entry-quick-options" aria-label="可选信息"/);
  assert.match(home, /type="hidden" name="note" value=\{entryNote\}/);
  assert.match(home, /className="entry-keypad" aria-label="金额数字键盘"/);
  assert.match(home, /form\.get\('amount'\)/);
  assert.match(css, /\.quick-entry-composer\{[^}]*overflow-y:auto/);
  assert.match(css, /\.entry-keypad\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css, /\.entry-note-field input\{[^}]*font-size:16px!important/);
});
