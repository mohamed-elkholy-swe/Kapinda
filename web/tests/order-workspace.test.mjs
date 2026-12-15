import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const source = await readFile(new URL('../src/orderDates.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { cairoOrderDay } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('order day uses Cairo midnight in winter and summer rather than the device timezone', () => {
  assert.equal(cairoOrderDay('2026-11-12T21:59:59Z'), '2026-11-12');
  assert.equal(cairoOrderDay('2026-11-12T22:00:00Z'), '2026-11-13');
  assert.equal(cairoOrderDay('2026-07-12T20:59:59Z'), '2026-07-12');
  assert.equal(cairoOrderDay('2026-07-12T21:00:00Z'), '2026-07-13');
});

const bundle = await build({ entryPoints: [new URL('../src/OrderWorkspace.tsx', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')], bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', write: false, external: ['react'], loader: { '.css': 'empty' } });
const mod = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports);
const { default: OrderWorkspace, CourierContact, RestaurantProgress } = mod.exports;

test('courier navigation uses the saved pin and lets Google Maps select the origin', () => {
  const { orderDestination } = mod.exports;
  const order = { notes: 'Call on arrival\nMap: https://www.openstreetmap.org/?mlat=30.19&mlon=31.13#map=17/30.19/31.13' };
  const url = new URL(orderDestination(order, true).map);
  assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
  assert.equal(url.searchParams.get('destination'), '30.19,31.13');
  assert.equal(url.searchParams.get('dir_action'), 'navigate');
  assert.equal(url.searchParams.has('origin'), false);
  const preview = orderDestination(order);
  assert.equal(new URL(preview.map).searchParams.get('query'), '30.19,31.13');
  assert.equal(preview.notes, 'Call on arrival');
  assert.equal(orderDestination({ notes: 'Call on arrival' }).map, undefined);
});
function renderWorkspace(props, hash = '#page=delivery') {
  const originalLocation = globalThis.location;
  globalThis.location = new URL(hash, 'https://kapinda.example');
  try {
    return renderToStaticMarkup(React.createElement(OrderWorkspace, props));
  } finally {
    if (originalLocation === undefined) delete globalThis.location;
    else globalThis.location = originalLocation;
  }
}
const t = (_ar, en) => en;
const order = { id: '42', status: 'READY', customerName: 'Buyer', customerPhone: '', customerAddress: '', area: 'City', total: 68, subtotal: 50, deliveryFee: 18, createdAt: '2026-11-12T15:00:00Z', items: [{ itemName: 'Meal', restaurantName: 'Kitchen', quantity: 1, lineTotal: 50 }] };

test('courier contact distinguishes unassigned from assigned profiles with missing details', () => {
  const render = o => renderToStaticMarkup(React.createElement(CourierContact, { order: o, t }));
  assert.match(render(order), /Not assigned yet/);
  const assigned = render({ ...order, deliveryAssigned: true });
  assert.match(assigned, /Name unavailable/);
  assert.match(assigned, /Phone unavailable/);
  assert.doesNotMatch(assigned, /Not assigned yet/);
  const contact = render({ ...order, deliveryAssigned: true, deliveryPersonName: '<Mohamed>', deliveryPersonPhone: '+20 100 000 0000' });
  assert.match(contact, /&lt;Mohamed&gt;/);
  assert.match(contact, /href="tel:\+201000000000"/);
});

test('customer courier row offers Call only when an assigned courier has a number', () => {
  const render = order => renderToStaticMarkup(React.createElement(CourierContact, { order, t, compact: true }));
  assert.match(render(order), /Not assigned yet/);
  assert.doesNotMatch(render({ ...order, deliveryAssigned: true, deliveryPersonName: 'Ahmed Hassan' }), /tel:/);
  const contact = render({ ...order, deliveryAssigned: true, deliveryPersonName: 'Ahmed Hassan', deliveryPersonPhone: '010 1234 5678' });
  assert.match(contact, /Ahmed Hassan/);
  assert.match(contact, /href="tel:01012345678"/);
  assert.match(contact, /Call/);
});

test('selected order has a dedicated screen with its actions and back button', () => {
  const html = renderWorkspace({ orders: [{ ...order, deliveryAssigned: true, deliveryPersonName: 'Mohamed Hassan',
    deliveryPersonPhone: '01012345678' }], filters: false, t, money: n => `${n} EGP`,
    action: () => React.createElement('button', {}, 'Claim order') }, '#page=delivery&staffOrder=42');
  assert.doesNotMatch(html, /workspace-queue-table/);
  assert.match(html, /workspace-details-screen/);
  assert.match(html, /Back to orders/);
  assert.match(html, /Mohamed Hassan/);
  assert.match(html, /tel:01012345678/);
  assert.match(html, /Claim order/);
});

test('mixed orders show each kitchens own progress once even when it has several items', () => {
  const html = renderToStaticMarkup(React.createElement(RestaurantProgress, { t, order: { ...order, status: 'PLACED', items: [
    { ...order.items[0], restaurantId: 'a', restaurantName: 'Kitchen A', restaurantStatus: 'READY' },
    { ...order.items[0], restaurantId: 'a', restaurantName: 'Kitchen A', restaurantStatus: 'READY' },
    { ...order.items[0], restaurantId: 'b', restaurantName: 'Kitchen B', restaurantStatus: 'ACCEPTED' },
  ] } }));
  assert.equal((html.match(/Kitchen A/g) || []).length, 1);
  assert.equal((html.match(/Kitchen B/g) || []).length, 1);
  assert.match(html, /Ready/);
  assert.match(html, /Accepted/);
});

test('Order dashboard groups a long mixed order and renders destination and payment details', () => {
  const detail = { ...order, customerPhone: '01012345678', customerAddress: 'Garden Street',
    notes: 'No ketchup\nMap: https://www.openstreetmap.org/?mlat=30&mlon=31#map=17/30/31',
    locationNotes: 'Ring the bell', discountCode: 'SAVE', total: 60,
    items: Array.from({ length: 24 }, (_, index) => ({ ...order.items[0], itemName: `Sample dish ${index}`,
      restaurantId: 'r' + (index % 3), restaurantName: 'Restaurant ' + (index % 3) })) };
  const html = renderToStaticMarkup(React.createElement(mod.exports.WorkspaceOrderDetails,
    { order: detail, t, money: n => `EGP ${n}`, timestamp: 'Today' }));
  assert.equal((html.match(/class="workspace-kitchen"/g) || []).length, 3);
  assert.equal((html.match(/Sample dish/g) || []).length, 24);
  assert.match(html, /tel:01012345678/);
  assert.match(html, /Location notes.*Ring the bell/);
  assert.match(html, /Order notes.*No ketchup/);
  assert.match(html, /Open map/);
  assert.match(html, /Discount.*SAVE.*EGP 8/);
});

test('Order dashboard hides absent notes, contact actions and discounts', () => {
  const html = renderToStaticMarkup(React.createElement(mod.exports.WorkspaceOrderDetails,
    { order: { ...order, notes: ' ', locationNotes: ' ' }, t, money: String, timestamp: 'Today' }));
  assert.doesNotMatch(html, /Location notes|Order notes|Discount|tel:|Open delivery location/);
  assert.match(html, /Delivery fee/);
});

test('all workspace variants show contact and map for orders before selecting a row', () => {
  const first = { ...order, id: 'first' };
  const second = { ...order, id: 'second', status: 'PLACED', customerName: 'Second customer',
    customerPhone: '01098765432', customerAddress: 'Second street',
    notes: 'Map: https://www.openstreetmap.org/?mlat=30&mlon=31#map=17/30/31' };
  for (const restaurant of [false, true]) {
    const html = renderWorkspace(
      { orders: [first, second], filters: false, restaurant, t, money: String }, restaurant ? '#page=restaurantOrders' : '#page=delivery');
    const queue = html.slice(html.indexOf('<tbody>'), html.indexOf('</tbody>'));
    assert.match(queue, /Second customer/);
    assert.match(queue, /href="tel:01098765432"/);
    assert.match(queue, /Second street/);
    assert.match(queue, /google\.com\/maps\/search\//);
    assert.doesNotMatch(html, /workspace-details-screen/);
  }
});

test('Arabic and English restaurant names are isolated on separate lines', () => {
  const html = renderWorkspace({ orders: [{ ...order, items: [
    { ...order.items[0], restaurantName: 'الأميرة' },
    { ...order.items[0], restaurantName: 'Crazy Wings' },
    { ...order.items[0], restaurantName: 'الأميرة' },
  ] }], filters: false, t, money: String });
  assert.match(html, /<small class="workspace-restaurant-name"><bdi>الأميرة<\/bdi><\/small><small class="workspace-restaurant-name"><bdi>Crazy Wings<\/bdi><\/small>/);
});
