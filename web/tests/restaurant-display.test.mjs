import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/restaurantDisplay.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {localizedDeliveryTime,localizedClock,restaurantIsOpen}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const ar=(a,e)=>a,en=(a,e)=>e;
test('restaurant duration converts Arabic and English minute ranges in either language',()=>{
 assert.equal(localizedDeliveryTime('25-35 min',ar),'25–35 دقيقة');
 assert.equal(localizedDeliveryTime('٣٠ دقيقة',en),'30 min');
 assert.equal(localizedDeliveryTime('25-35',en),'25–35 min');
});
test('opening status handles overnight Cairo hours',()=>{
 assert.equal(restaurantIsOpen('16:00','04:00',new Date('2026-12-11T01:00:00Z')),true);
 assert.equal(restaurantIsOpen('16:00','04:00',new Date('2026-12-11T02:00:00Z')),false);
 assert.match(localizedClock('16:00',en),/4:00/);
});

test('unconfirmed delivery information is localized regardless of the saved language',()=>{
 assert.equal(localizedDeliveryTime('غير مؤكد',en),'Unconfirmed');
 assert.equal(localizedDeliveryTime('Unconfirmed',ar),'غير مؤكد');
 assert.equal(localizedDeliveryTime('Not confirmed',ar),'غير مؤكد');
 assert.equal(localizedDeliveryTime('',en),'Unconfirmed');
});
