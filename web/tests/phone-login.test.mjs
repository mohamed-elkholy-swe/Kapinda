import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/phoneLoginUtils.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {normalizeEgyptianPhone,asciiDigits,phoneLoginError}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
test('Egyptian numbers accept local, international and Arabic digit input',()=>{
 assert.equal(normalizeEgyptianPhone('01012345678'),'+201012345678');
 assert.equal(normalizeEgyptianPhone('+20 101 234 5678'),'+201012345678');
 assert.equal(normalizeEgyptianPhone('٠١٠١٢٣٤٥٦٧٨'),'+201012345678');
 assert.equal(normalizeEgyptianPhone('123'),null);
 assert.equal(asciiDigits('١٢٣٤٥٦'),'123456');
});
test('OTP errors use the selected language without exposing unexpected error details',()=>{
 const error=new Error('Invalid code / رمز غير صحيح');
 assert.equal(phoneLoginError(error,(a,e)=>a),'رمز غير صحيح');
 assert.equal(phoneLoginError(error,(a,e)=>e),'Invalid code');
 assert.doesNotMatch(phoneLoginError(new Error('private detail'),(a,e)=>e),/private detail/);
});
