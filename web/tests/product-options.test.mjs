import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../src/productOptions.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
const {configuredProduct,configurationKey,activeOffer,effectivePrice,findConfiguredCartLine,withCampaignPrice,repriceCartLine,appearsInOffersCategory}=await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('store-wide pricing keeps ordinary items in their menu categories', () => {
  const date = new Date('2026-12-15T12:00:00Z');
  const product = withCampaignPrice({ id: 'meal', price: 100 }, 'store', [{ restaurantId: 'store', discountPercent: 20 }]);
  const selectedItems = new Set(['selected']);
  assert.equal(effectivePrice(product, date), 80);
  assert.equal(appearsInOffersCategory(product, selectedItems, date), false);
  assert.equal(appearsInOffersCategory({ ...product, id: 'selected' }, selectedItems, date), true);
  assert.equal(appearsInOffersCategory({ ...product, offerPrice: 70 }, selectedItems, date), true);
  assert.equal(appearsInOffersCategory({ ...product, offerPrice: 70, offerEnd: '2026-12-14' }, selectedItems, date), false);
});
const item={price:100,options:[{id:'size',nameAr:'الحجم',nameEn:'Size',type:'single',required:true,minChoices:0,maxChoices:1,choices:[{id:'small',nameAr:'صغير',nameEn:'Small',priceDelta:0},{id:'large',nameAr:'كبير',nameEn:'Large',priceDelta:30}]}]};
test('requires a size and adds the selected surcharge',()=>{assert.throws(()=>configuredProduct(item,[]));assert.throws(()=>configuredProduct(item,[{optionId:'size',choiceIds:['small','large']}]));assert.equal(configuredProduct(item,[{optionId:'size',choiceIds:['large']}]).price,130);});
test('different configurations stay separate; choice ordering does not duplicate lines',()=>{assert.notEqual(configurationKey('r','i',[{optionId:'size',choiceIds:['small']}]),configurationKey('r','i',[{optionId:'size',choiceIds:['large']}]));assert.equal(configurationKey('r','i',[{optionId:'extras',choiceIds:['a','b']}]),configurationKey('r','i',[{optionId:'extras',choiceIds:['b','a']}]));});
test('clearing an optional choice is equivalent to leaving it untouched',()=>{assert.equal(configurationKey('r','i',[]),configurationKey('r','i',[{optionId:'extras',choiceIds:[]},{optionId:'text',text:'  '}]));});

test('offers use inclusive Cairo dates and preserve option surcharge',()=>{const offer={...item,offerPrice:70,offerStart:'2026-12-10',offerEnd:'2026-12-10'};assert.equal(effectivePrice(offer,new Date('2026-12-09T22:00:00Z')),70);assert.equal(effectivePrice(offer,new Date('2026-12-10T22:00:00Z')),100);assert.equal(activeOffer({...offer,active:false},new Date('2026-12-10T10:00:00Z')),false);assert.equal(configuredProduct({...item,offerPrice:70},[{optionId:'size',choiceIds:['large']}]).price,100);});

test('product dialog quantity matches the selected basket configuration, including legacy lines',()=>{const small=[{optionId:'size',choiceIds:['small']}],large=[{optionId:'size',choiceIds:['large']}];const lines=[{restaurantId:'r',menuItemId:'i',selections:small,quantity:2},{restaurantId:'r',menuItemId:'i',key:configurationKey('r','i',large),selections:large,quantity:4}];assert.equal(findConfiguredCartLine(lines,'r','i',small).quantity,2);assert.equal(findConfiguredCartLine(lines,'r','i',large).quantity,4);assert.equal(findConfiguredCartLine(lines,'r','i',[]),undefined);assert.equal(findConfiguredCartLine([{restaurantId:'r',menuItemId:'plain',quantity:3}],'r','plain',[]).quantity,3);});

test('percentage offers discount each configured size using the same rounding as checkout', () => {
  const offer = { ...item, offerPercent: 20, offerStart: '2026-12-10', offerEnd: '2026-12-10' };
  const date = new Date('2026-12-10T12:00:00Z');
  assert.equal(effectivePrice(offer, date), 80);
  assert.equal(effectivePrice(offer, date, 30), 104);
  assert.equal(effectivePrice(offer, date, 32), 106);
  assert.equal(effectivePrice(offer, new Date('2026-12-11T12:00:00Z'), 30), 130);
});

test('full size prices replace the base price before extras and offers', () => {
  const size = { ...item.options[0], type: 'size',
    choices: [{ id: 'large', nameAr: 'كبير', nameEn: 'Large', priceDelta: 0, sizePrice: 130 }] };
  const extras = { ...item.options[0], id: 'extras', type: 'multiple', required: false,
    choices: [{ id: 'cheese', nameAr: 'جبنة', nameEn: 'Cheese', priceDelta: 20 }] };
  const product = { ...item, options: [size, extras] };
  const selections = [{ optionId: 'size', choiceIds: ['large'] }, { optionId: 'extras', choiceIds: ['cheese'] }];
  assert.equal(configuredProduct(product, selections).price, 150);
  assert.equal(configuredProduct({ ...product, offerPercent: 20 }, selections).price, 120);
});

test('store and selected-item offers reprice existing basket lines using the best discount', () => {
  const offers = [
    { restaurantId: 'r', itemIds: [], discountPercent: 20 },
    { restaurantId: 'r', itemIds: ['featured'], discountPercent: 30 },
    { restaurantId: 'r', itemIds: ['featured'], hidden: true, discountPercent: 90 },
  ];
  const featured = { ...item, id: 'featured' };
  const selections = [{ optionId: 'size', choiceIds: ['large'] }];
  const line = { restaurantId: 'r', selections, price: 130, quantity: 2 };
  assert.equal(repriceCartLine(line, featured, offers).price, 91);
  assert.equal(repriceCartLine(line, { ...featured, id: 'regular' }, offers).price, 104);
  assert.equal(repriceCartLine({ ...line, restaurantId: 's' }, featured, offers).price, 130);
  assert.equal(configuredProduct(withCampaignPrice({ ...featured, offerPercent: 40 }, 'r', offers), selections).price, 78);
  assert.equal(configuredProduct(withCampaignPrice({ ...featured, offerPrice: 50 }, 'r', offers), selections).price, 80);
});
