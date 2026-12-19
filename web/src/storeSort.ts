import type { RestaurantSummary } from './types';
export type StoreSort = 'recommended' | 'rating';
export type StoreAvailability = 'open' | 'closed' | 'inactive';
const cairoTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function storeAvailability(store: Pick<RestaurantSummary, 'active' | 'openingTime' | 'closingTime'>, now = new Date()): StoreAvailability {
  if (store.active === false) return 'inactive';
  const start = store.openingTime, end = store.closingTime;
  const valid = (value: string | null | undefined): value is string => !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!valid(start) || !valid(end) || start === end) return 'open';
  const time = cairoTime.format(now);
  return (start < end ? time >= start && time < end : time >= start || time < end) ? 'open' : 'closed';
}
export function sortStores<T extends Pick<RestaurantSummary, 'active' | 'priority' | 'rating' | 'name' | 'openingTime' | 'closingTime'>>(stores: readonly T[], sort: StoreSort, now = new Date()): T[] {
  return stores.map(store => ({
    store,
    unavailable: Number(storeAvailability(store, now) !== 'open'),
    rank: sort === 'rating' ? -(Number.parseFloat(store.rating) || 0) : store.priority ?? 3,
  })).sort((a, b) => a.unavailable - b.unavailable || a.rank - b.rank
    || a.store.name.localeCompare(b.store.name)).map(({ store }) => store);
}
