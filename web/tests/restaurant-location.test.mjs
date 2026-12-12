import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/restaurantLocation.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {isGoogleMapsUrl,localizedRestaurantAddress,restaurantPinFromUrl,restaurantPinUrl}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
test('restaurant edit fills the pickup coordinates only from an explicit pin', () => {
  const pin = {lat:30.19,lng:31.13,label:''};
  assert.deepEqual(restaurantPinFromUrl(restaurantPinUrl(pin.lat,pin.lng)),pin);
  assert.deepEqual(restaurantPinFromUrl('https://www.google.com/maps/place/Shop/@30.17,31.11,15z/data=!3d30.19!4d31.13'),pin);
  assert.equal(restaurantPinFromUrl('https://www.google.com/maps/@30.17,31.11,15z'),null);
  assert.equal(restaurantPinFromUrl('https://maps.app.goo.gl/short'),null);
});
test('Google Maps share URLs and selected pin URLs are accepted, lookalike hosts are rejected',()=>{
 for(const url of ['https://maps.app.goo.gl/example','https://goo.gl/maps/example','https://www.google.com/maps/place/Example',restaurantPinUrl(30.19,31.13)])assert.equal(isGoogleMapsUrl(url),true);
 for(const url of ['https://maps.app.goo.gl.evil.test/example','javascript:alert(1)','https://www.google.com/url?q=evil','https://user@maps.app.goo.gl/example'])assert.equal(isGoogleMapsUrl(url),false);
});
test('addresses follow the customer language, preserving the legacy address until edited',()=>{
 const details={address:'Old address',addressAr:'القناطر الخيرية',addressEn:'El Qanater'};
 assert.equal(localizedRestaurantAddress(details,'ar'),'القناطر الخيرية');
 assert.equal(localizedRestaurantAddress(details,'en'),'El Qanater');
 assert.equal(localizedRestaurantAddress({address:'Old address'},'ar'),'Old address');
});
