import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/orderingHours.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { localizeOrderingMessage, orderingNoticeAr, orderingNoticeEn } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('the checkout response is localized and directs customers to support', () => {
  assert.match(orderingNoticeEn, /not accepting orders right now.*call support/i);
  assert.match(orderingNoticeAr, /يرجى الاتصال بالدعم/);
  assert.equal(localizeOrderingMessage(orderingNoticeEn, ar => ar), orderingNoticeAr);
});
