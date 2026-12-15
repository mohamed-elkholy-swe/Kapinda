import { createContext, useContext, useMemo } from 'react';
import type { Order } from './types';

export const StoreNames = createContext<ReadonlyMap<string, string>>(new Map());

export function useLocalizedOrders(orders: Order[]) {
  const names = useContext(StoreNames);
  return useMemo(() => orders.map(order => ({
    ...order,
    items: order.items.map(item => ({
      ...item,
      restaurantName: names.get(item.restaurantId ?? '') || item.restaurantName,
    })),
  })), [orders, names]);
}
