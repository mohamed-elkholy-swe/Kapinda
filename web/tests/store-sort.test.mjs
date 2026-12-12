import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source = await readFile(new URL('../src/storeSort.ts', import.meta.url), 'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {sortStores,storeAvailability}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const stores=[{name:'Low',priority:5,rating:'4.9'},{name:'High',priority:1,rating:'3.5'},{name:'Legacy',rating:'New'},{name:'Closed',priority:1,rating:'5',active:false}];
test('recommended sorts active stores by 1 to 5 and uses priority 3 for legacy stores',()=>{
 assert.deepEqual(sortStores(stores,'recommended').map(s=>s.name),['High','Legacy','Low','Closed']);
 assert.equal(stores[0].name,'Low');
});
test('highest rated ignores priority and keeps unavailable stores last',()=>{
 assert.deepEqual(sortStores(stores,'rating').map(s=>s.name),['Low','High','Legacy','Closed']);
});

test('inactive takes precedence and overnight hours use Cairo time',()=>{const r={openingTime:'16:00',closingTime:'04:00'};assert.equal(storeAvailability(r,new Date('2026-12-11T14:00:00Z')),'open');assert.equal(storeAvailability(r,new Date('2026-12-12T02:00:00Z')),'closed');assert.equal(storeAvailability({...r,active:false},new Date('2026-12-12T02:00:00Z')),'inactive');assert.equal(storeAvailability({}),'open');});
