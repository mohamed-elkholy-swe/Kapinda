import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';

test('reviews links retain restaurant identity through back and forward navigation', async()=>{
  const cleanups=[],values=[];globalThis.window=new EventTarget();globalThis.location=new URL('http://localhost/#restaurant=kitchen&page=restaurant');
  const entries=[location.href];globalThis.history={replaceState(_s,_t,url){location=new URL(url)},pushState(_s,_t,url){location=new URL(url);entries.push(location.href)}};
  globalThis.reviewReact={useEffect(fn){cleanups.push(fn())},useState(initial){const i=values.length;values.push(initial());return[values[i],v=>values[i]=v]}};
  const source=await readFile(new URL('../src/useHistoryState.ts',import.meta.url),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
  const code=outputText.replace(/import .*? from 'react';/,'const {useEffect,useState}=globalThis.reviewReact;');
  const hook=(await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).default;
  hook('restaurant','');const[,navigate]=hook('page','browse');navigate('reviews');await Promise.resolve();
  assert.equal(new URLSearchParams(location.hash.slice(1)).get('restaurant'),'kitchen');assert.deepEqual(values,['kitchen','reviews']);
  location=new URL(entries[0]);window.dispatchEvent(new Event('popstate'));assert.deepEqual(values,['kitchen','restaurant']);
  location=new URL(entries[1]);window.dispatchEvent(new Event('popstate'));assert.deepEqual(values,['kitchen','reviews']);cleanups.forEach(fn=>fn());
});
