import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('quick-entry prevents trapped zoom and hides optional fields behind compact keypad chips', async () => {
  const projectRoot = process.env.QUICK_ENTRY_PROJECT_ROOT;
  const homePath = projectRoot ? `${projectRoot}/src/LedgerHome.tsx` : new URL('../src/LedgerHome.tsx', import.meta.url);
  const cssPath = projectRoot ? `${projectRoot}/src/style.css` : new URL('../src/style.css', import.meta.url);
  const home = await readFile(homePath, 'utf8');
  const css = await readFile(cssPath, 'utf8');
  const checks = [
    [/className="amount-entry-card" aria-label="金额和北京时间"/.test(home), 'amount panel is present'],
    [/className="entry-time-chip"[\s\S]*北京时间/.test(home), 'Beijing time chip is present'],
    [/placeholder="点击填写备注"/.test(home), 'note field is present'],
    [/className="entry-keypad" aria-label="金额数字键盘"/.test(home), 'custom keypad is present'],
    [/className="quick-entry-content quick-category-content"/.test(home), 'category pane is present'],
    [/\.quick-entry-composer\{[^}]*max-height:56%;overflow-x:hidden;overflow-y:auto/.test(css), 'composer is viewport bounded'],
    [/\.entry-keypad\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/.test(css), 'keypad has four columns'],
    [/\.quick-entry-content-form>\.quick-entry-top \.entry-switch\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css), 'expense and income tabs share equal width'],
    [/\.quick-entry-content-form>\.quick-entry-composer\{display:flex;flex:0 0 auto;flex-direction:column;gap:5px;max-height:none;overflow:visible/.test(css), 'composer no longer clips its controls'],
    [/\.quick-entry-content-form \.entry-keypad\{flex:0 0 auto;grid-template-rows:repeat\(4,minmax\(0,1fr\)\);height:clamp\(/.test(css), 'all keypad rows fit a bounded touch area'],
    [/type="hidden" name="amount"/.test(home), 'amount is submitted without keyboard focus'],
    [/className="entry-quick-options" aria-label="可选信息"/.test(home), 'optional information is placed in compact controls'],
    [/aria-expanded={entryAccountOpen}/.test(home), 'account selection is toggleable'],
    [/aria-expanded={entryNoteOpen}/.test(home), 'note is toggleable'],
    [/type="hidden" name="account" value={entryAccountId}/.test(home), 'default account remains submitted while selector is collapsed'],
    [/user-scalable=no/.test(home) && /maximum-scale=1/.test(home), 'zoom is constrained while quick entry is open'],
    [/document\.addEventListener\('touchmove', blockPinchZoom, \{ passive: false \}\)/.test(home), 'pinch zoom gesture is prevented inside the modal'],
    [/--quick-entry-viewport-left/.test(home) && /--quick-entry-viewport-width/.test(home), 'modal tracks visual viewport size and offset'],
    [/\.quick-entry-backdrop\{inset:auto;top:var\(--quick-entry-viewport-top,0px\);left:var\(--quick-entry-viewport-left,0px\);right:auto;bottom:auto;width:var\(--quick-entry-viewport-width,100vw\)/.test(css), 'backdrop remains within visible Safari viewport'],
  ];
  for (const [passed, message] of checks) assert.ok(passed, message);
});
