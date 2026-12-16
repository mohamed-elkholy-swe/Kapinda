import { useEffect, useState, type SetStateAction } from 'react';

let pending: URL | null = null;
const eventName = 'kapinda:navigate';

// Clean only after a complete navigation batch, regardless of setter order.
function cleanRoute(url: URL) {
  const params = new URLSearchParams(url.hash.slice(1));
  const page = params.get('page') || 'browse';
  const section = params.get('admin') || 'overview';
  const active: Record<string, boolean> = {
    restaurant: page === 'restaurant' || page === 'reviews',
    restaurantOffers: page === 'restaurant',
    admin: page === 'admin',
    orderId: page === 'orders' || page === 'track',
    menuRestaurant: page === 'admin' && section === 'menu',
    editRestaurant: page === 'admin' && section === 'restaurant-form',
    adminUserId: page === 'admin' && section === 'users',
    deliveries: page === 'delivery',
    staffOrder: page === 'delivery' || page === 'restaurantOrders' || (page === 'admin' && ['orders', 'overview'].includes(section)),
    managedRestaurant: page === 'workspace',
    restaurantTab: page === 'workspace' && !!params.get('managedRestaurant'),
  };
  for (const [key, keep] of Object.entries(active)) {
    if (!keep) params.delete(key);
  }
  if (page === 'browse') params.delete('page');
  url.hash = params.toString();
  return url;
}

function cleanCurrentRoute() {
  const target = cleanRoute(new URL(location.href));
  if (target.href !== location.href) history.replaceState(null, '', target);
}
export default function useHistoryState<T extends string>(key: string, fallback: T) {
  const read = () => new URLSearchParams(cleanRoute(new URL(location.href)).hash.slice(1)).get(key) as T || fallback;
  const [value, update] = useState<T>(read);
  useEffect(() => {
    const sync = () => {
      cleanCurrentRoute();
      update(read());
    };
    cleanCurrentRoute();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener(eventName, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(eventName, sync);
    };
  }, [key, fallback]);
  const setValue = (next: SetStateAction<T>) => {
    const scheduled = !!pending;
    pending ||= new URL(location.href);
    const params = new URLSearchParams(pending.hash.slice(1));
    const current = params.get(key) as T || fallback;
    const result = typeof next === 'function' ? next(current) : next;
    if (result === fallback) params.delete(key); else params.set(key, result);
    pending.hash = params.toString();
    if (!scheduled) queueMicrotask(() => {
      const target = pending && cleanRoute(pending); pending = null;
      if (target && target.href !== location.href) {
        const state = new URLSearchParams(target.hash.slice(1)).get('page') === 'notifications'
          ? { kapindaNotifications: true } : null;
        history.pushState(state, '', target);
        window.dispatchEvent(new Event(eventName));
      }
    });
  };
  return [value, setValue] as const;
}
