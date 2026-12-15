/* FCM Web Push uses the browser Push API. No external scripts or private credentials. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch { return; }
  const data = payload?.data || payload?.notification;
  if (!data?.title || !data?.body) return;
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, icon: '/icons/kapinda-192.png', badge: '/icons/kapinda-badge-96.png',
    tag: data.tag || 'kapinda-order',
    data: { url: '/#page=notifications', offerRestaurantId: data.offerRestaurantId },
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const restaurantId = event.notification.data?.offerRestaurantId;
  const route = typeof restaurantId === 'string' && restaurantId.trim()
    ? new URLSearchParams({ page: 'restaurant', restaurant: restaurantId, restaurantOffers: '1' }).toString()
    : 'page=notifications';
  const url = new URL('/#' + route, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.navigate(url); await existing.focus(); }
    else await self.clients.openWindow(url);
  })());
});
