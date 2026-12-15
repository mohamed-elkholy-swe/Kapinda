import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/orderOptionSummary.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { orderOptionSummary, selectedOptionText } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
const ar = a => a;
const en = (_, e) => e;

test('the same saved order shows the size in the current language', () => {
  const size = 'حجم / size: وسط / medium';
  assert.equal(orderOptionSummary(size, ar), 'حجم: وسط');
  assert.equal(orderOptionSummary(size, en), 'size: medium');
});

test('size formatting preserves free text and older single-language values', () => {
  const note = 'ملاحظات / Notes: ketchup / mayo';
  assert.equal(orderOptionSummary(note + ' · الحجم / Size: كبير / Large', en), 'Notes: ketchup / mayo · Size: Large');
  assert.equal(orderOptionSummary('الحجم / Size: XL', ar), 'الحجم: XL');
  assert.equal(orderOptionSummary('Size: Medium', ar), 'Size: Medium');
});

test('legacy single and multiple choices localize together', () => {
  const summary = 'خبز / Bread: أبيض / White · إضافات / Extras: جبنة / Cheese, صوص / Sauce';
  assert.equal(orderOptionSummary(summary, ar), 'خبز: أبيض · إضافات: جبنة، صوص');
  assert.equal(orderOptionSummary(summary, en), 'Bread: White · Extras: Cheese, Sauce');
});

test('saved translations preserve customer text even with bilingual delimiters', () => {
  const item = {selectedOptionsAr: 'تعليمات: صوص / sauce · A: B', selectedOptionsEn: 'Instructions: صوص / sauce · A: B'};
  assert.equal(selectedOptionText(item, ar), item.selectedOptionsAr);
  assert.equal(selectedOptionText(item, en), item.selectedOptionsEn);
});

test('order store names switch with the catalog and fall back to the saved name', async () => {
  const {createElement} = await import('react');
  const {renderToStaticMarkup} = await import('react-dom/server');
  const {createRequire} = await import('node:module');
  const code = await readFile(new URL('../src/useLocalizedOrders.ts', import.meta.url), 'utf8');
  const mod = {};
  const js = ts.transpileModule(code, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}});
  new Function('require', 'exports', js.outputText)(createRequire(import.meta.url), mod);
  const orders = [{items: [{restaurantId: '1', restaurantName: 'Original'}]}];
  function Example() { return mod.useLocalizedOrders(orders)[0].items[0].restaurantName; }
  for (const name of ['المطعم', 'Restaurant', '']) {
    const value = new Map([['1', name]]);
    assert.equal(renderToStaticMarkup(createElement(mod.StoreNames.Provider, {value}, createElement(Example))), name || 'Original');
  }
});
