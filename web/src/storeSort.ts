import type { RestaurantSummary } from './types';
export type StoreSort = 'recommended' | 'rating';
export type StoreAvailability = 'open' | 'closed' | 'inactive';
export function storeAvailability(store: Pick<RestaurantSummary, 'active' | 'openingTime' | 'closingTime'>, now = new Date()): StoreAvailability {
  if (store.active === false) return 'inactive';
  const start = store.openingTime, end = store.closingTime;
  const valid = (value: string | null | undefined): value is string => !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!valid(start) || !valid(end) || start === end) return 'open';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const time = parts.find(p => p.type === 'hour')?.value + ':' + parts.find(p => p.type === 'minute')?.value;
  return (start < end ? time >= start && time < end : time >= start || time < end) ? 'open' : 'closed';
}
export function sortStores<T extends Pick<RestaurantSummary, 'active' | 'priority' | 'rating' | 'name' | 'openingTime' | 'closingTime'>>(stores: readonly T[], sort: StoreSort, now = new Date()): T[] {
  return [...stores].sort((a, b) => Number(storeAvailability(a, now) !== 'open') - Number(storeAvailability(b, now) !== 'open')
    || (sort === 'rating' ? (Number.parseFloat(b.rating) || 0) - (Number.parseFloat(a.rating) || 0) : (a.priority ?? 3) - (b.priority ?? 3))
    || a.name.localeCompare(b.name));
}
