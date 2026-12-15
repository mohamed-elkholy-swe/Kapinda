import { useLocalizedOrders } from './useLocalizedOrders';
import { selectedOptionText } from './orderOptionSummary';
import Icon from './Icon';
import useHistoryState from './useHistoryState';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StatusBadge, statusLabel, type Translate } from './OrderStatus';
import { statuses, type Order } from './types';
import './order-workspace.css';
import { cairoOrderDay } from './orderDates';

export function CourierContact({ order, t, compact = false }: { order: Order; t: Translate; compact?: boolean }) {
  const assigned = order.deliveryAssigned || !!order.deliveryPersonName || !!order.deliveryPersonPhone;
  const phone = order.deliveryPersonPhone?.replace(/[^+0-9]/g, '');
  if (compact) return <div className="customer-courier">
    <span className="customer-order-icon"><Icon name="truck" size={22} /></span>
    <div><small>{t('مندوب التوصيل', 'Delivery partner')}</small>
      <strong>{assigned ? order.deliveryPersonName || t('الاسم غير متاح', 'Name unavailable') : t('لم يتم تعيين مندوب بعد', 'Not assigned yet')}</strong>
    </div>
    {assigned && phone && <a className="customer-courier-call" href={`tel:${phone}`}><Icon name="phone" size={16} />{t('اتصال', 'Call')}</a>}
  </div>;
  return <div className="courier-contact"><strong>{t('مندوب التوصيل', 'Delivery partner')}</strong>{assigned ? <><p>{order.deliveryPersonName || t('الاسم غير متاح', 'Name unavailable')}</p>{phone ? <a className="order-courier-phone" href={`tel:${phone}`}>☎ <span dir="ltr">{order.deliveryPersonPhone}</span></a> : <p className="muted">{t('رقم الهاتف غير متاح', 'Phone unavailable')}</p>}</> : <><p>{t('لم يتم تعيين مندوب بعد', 'Not assigned yet')}</p><small className="muted">{t('بيانات المندوب تظهر بعد استلام الطلب.', 'Courier details appear after the order is claimed.')}</small></>}</div>;
}

export function orderDestination(order: Order, navigate = false) {
  const map = order.notes?.match(/(?:^|\n)Map: (https:\/\/www\.openstreetmap\.org\/\?mlat=-?[\d.]+&mlon=-?[\d.]+#map=17\/-?[\d.]+\/-?[\d.]+)$/);
  const notes = map ? order.notes?.slice(0, map.index).trim() : order.notes;
  return { map: map ? googleOrderMap(map[1], navigate) : undefined, notes };
}

function googleOrderMap(map: string, navigate: boolean) {
  const pin = new URL(map).searchParams;
  const latitude = pin.get('mlat');
  const longitude = pin.get('mlon');
  if (!latitude || !longitude || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))
      || Math.abs(Number(latitude)) > 85 || Math.abs(Number(longitude)) > 180) return undefined;

  const coordinates = `${latitude},${longitude}`;
  if (!navigate) return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: coordinates })}`;
  const directions = new URLSearchParams({ api: '1', destination: coordinates,
    travelmode: 'driving', dir_action: 'navigate' });
  return `https://www.google.com/maps/dir/?${directions}`;
}

export function RestaurantProgress({ order, t }: { order: Order; t: Translate }) {
  const kitchens = [...new Map(order.items.map(item => [item.restaurantId || item.restaurantName, item])).values()];
  if (!kitchens.some(item => item.restaurantStatus)) return null;
  return <div className="restaurant-progress" aria-label={t('حالة كل مطعم', 'Restaurant progress')}>{kitchens.map((item, index) => <div key={item.restaurantId || index}><bdi>{item.restaurantName}</bdi><StatusBadge status={item.restaurantStatus || order.status} t={t} /></div>)}</div>;
}

type Props = {
  orders: Order[];
  t: Translate;
  money: (value: number) => string;
  action?: (order: Order) => ReactNode;
  filters?: boolean;
  restaurant?: boolean;
  navigate?: (order: Order) => boolean;
  initialOrderId?: string;
  onInitialOrderHandled?: () => void;
};

export default function OrderWorkspace({ orders: savedOrders, t, money, action, filters = true, restaurant = false, navigate, initialOrderId, onInitialOrderHandled }: Props) {
  const orders = useLocalizedOrders(savedOrders);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [day, setDay] = useState(() => cairoOrderDay(new Date()));
  const [selectedId, setSelectedId] = useHistoryState<string>('staffOrder', '');
  const detailHeading = useRef<HTMLHeadingElement>(null);

  const query = search.trim().toLowerCase();
  const list = filters ? orders.filter(order =>
    (!day || cairoOrderDay(order.createdAt) === day) &&
    (status === 'all' || status === order.status) &&
    [order.id, order.customerName, order.customerPhone, order.customerAddress, order.area,
      ...order.items.flatMap(item => [item.itemName, item.restaurantName])].join(' ').toLowerCase().includes(query)
  ) : orders;
  const requestedOrder = initialOrderId ? orders.find(order => order.id === initialOrderId) : undefined;
  const selected = requestedOrder || orders.find(order => order.id === selectedId);

  useEffect(() => {
    if (!requestedOrder) return;
    setSelectedId(requestedOrder.id);
    setSearch('');
    setStatus('all');
    setDay(cairoOrderDay(requestedOrder.createdAt));
    onInitialOrderHandled?.();
  }, [requestedOrder, onInitialOrderHandled]);

  useEffect(() => {
    detailHeading.current?.focus();
  }, [selected?.id]);
  function timestamp(order: Order) {
    return new Date(order.createdAt).toLocaleString(t('ar-EG', 'en-EG'), {
      timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  }

  if (selected) return <section className="order-workspace workspace-details-screen" aria-labelledby="staff-order-title">
    <button className="workspace-back" type="button" onClick={() => setSelectedId('')}>
      {t('العودة إلى الطلبات', 'Back to orders')}
    </button>
    <WorkspaceOrderDetails order={selected} t={t} money={money} timestamp={timestamp(selected)}
      action={action?.(selected)} restaurant={restaurant} headingRef={detailHeading} navigate={navigate?.(selected)} />
  </section>;
  return <div className="order-workspace">
    {filters && <div className="toolbar workspace-toolbar">
      <label className="workspace-search"><span>{t('البحث في الطلبات', 'Search orders')}</span>
        <input value={search} onChange={event => setSearch(event.target.value)} placeholder={t('العميل أو رقم الطلب أو المطعم', 'Customer, order number or restaurant')} />
      </label>
      <label><span>{t('الحالة', 'Status')}</span>
        <select value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">{t('كل الحالات', 'All statuses')}</option>
          {statuses.map(value => <option key={value} value={value}>{statusLabel(value, t)}</option>)}
        </select>
      </label>
      <label><span>{t('تاريخ الطلب بتوقيت القاهرة', 'Order day in Cairo')}</span>
        <input type="date" value={day} onChange={event => setDay(event.target.value)} />
      </label>
      <button onClick={() => setDay('')}>{t('كل الأيام', 'All days')}</button>
      <span className="muted">{list.length} {t('طلب', 'orders')}</span>
    </div>}
    {!list.length ? <div className="empty">{t('لا توجد طلبات مطابقة', 'No orders match these filters.')}</div> :
        <div className="workspace-queue panel" role="region" aria-label={t('قائمة الطلبات', 'Order queue')} tabIndex={0}>
          <table className="workspace-queue-table">
            <thead><tr>
              <th scope="col">{t('الطلب', 'Order')}</th>
              <th scope="col">{t('العميل', 'Customer')}</th>
              <th scope="col">{t('الحالة', 'Status')}</th>
              <th scope="col">{restaurant ? t('إجمالي الأصناف', 'Items subtotal') : t('الإجمالي', 'Total')}</th>
            </tr></thead>
            <tbody>{list.map(order => <tr key={order.id} className="workspace-order-row" onClick={event => {
              if (!(event.target instanceof Element) || event.target.closest('a, button')) return;
              setSelectedId(order.id);
            }}>
              <td>
                <button type="button"
                  aria-label={t('عرض الطلب', 'View order') + ' ' + order.id} onClick={() => setSelectedId(order.id)}>#{order.id}</button>
                {[...new Set(order.items.map(item => item.restaurantName?.trim()).filter(Boolean))].map(name =>
                  <small key={name} className="workspace-restaurant-name"><bdi>{name}</bdi></small>
                )}
                <small>{timestamp(order)}</small>
              </td>
              <td><OrderCustomer order={order} t={t} navigate={navigate?.(order)} /></td>
              <td><StatusBadge status={order.status} t={t} /></td>
              <td><strong>{money(order.total)}</strong></td>
            </tr>)}</tbody>
          </table>
        </div>
    }
  </div>;
}

function OrderCustomer({ order, t, showNotes = false, navigate }: { order: Order; t: Translate; showNotes?: boolean; navigate?: boolean }) {
  const { map } = orderDestination(order, navigate);
  const phone = order.customerPhone?.replace(/[^+0-9]/g, '');
  const address = order.customerAddress?.trim();
  const area = order.area?.trim();
  return <div className="workspace-customer">
    <strong><bdi>{order.customerName?.trim() || t('الاسم غير متاح', 'Name unavailable')}</bdi></strong>
    {phone && <a href={`tel:${phone}`}><Icon name="phone" size={16} /> <bdi>{order.customerPhone}</bdi></a>}
    {(address || area || map) && <div className="workspace-location">
      {area && area !== address && <strong><bdi>{area}</bdi></strong>}
      {address && <span dir="auto" className={showNotes ? 'workspace-note' : 'workspace-location-preview'}>{address}</span>}
      {map && <a href={map} target="_blank" rel="noreferrer"><Icon name="pin" size={16} />{t('فتح الخريطة', 'Open map')}</a>}
    </div>}
    {showNotes && order.locationNotes?.trim() && <p className="workspace-note"><strong>{t('ملاحظات الموقع', 'Location notes')}</strong><br />{order.locationNotes}</p>}
  </div>;
}

export function WorkspaceOrderDetails({ order, t, money, timestamp, action, restaurant = false, headingRef, navigate }: {
  order: Order; t: Translate; money: (value: number) => string; timestamp: string;
  action: ReactNode; restaurant?: boolean; headingRef?: React.Ref<HTMLHeadingElement>; navigate?: boolean;
}) {
  const { notes } = orderDestination(order);
  const groups = new Map<string, Order['items']>();
  for (const item of order.items) {
    const key = item.restaurantId || item.restaurantName || '';
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const discount = Math.max(0, order.subtotal + order.deliveryFee + (order.serviceFee ?? 0) - (order.deliveryDiscount ?? 0) - order.total);
  return <article className="workspace-order-detail panel">
    <header className="order-card-top">
      <StatusBadge status={order.status} t={t} />
    </header>
    <div><h2 id="staff-order-title" ref={headingRef} tabIndex={-1}>{t('تفاصيل الطلب', 'Order details')} #{order.id}</h2><time className="muted">{timestamp}</time></div>
    <section className="workspace-detail-section">
      <h3>{t('العميل وموقع التوصيل', 'Customer & destination')}</h3>
      <OrderCustomer order={order} t={t} showNotes navigate={navigate} />
    </section>
    {order.status === 'CANCELLED' && order.cancellationReason && <p className="workspace-note">
      <strong>{t('سبب الإلغاء', 'Cancellation reason')}</strong><br /><bdi>{order.cancellationReason}</bdi>
    </p>}
    {action && <div className="workspace-detail-action">{action}</div>}
    <section className="workspace-detail-section">
      <h3>{t('المطاعم والأصناف', 'Restaurants & items')}</h3>
      {[...groups].map(([key, items]) => <section className="workspace-kitchen" key={key}>
        <div className="order-card-top"><h4><bdi>{items[0].restaurantName || t('أصناف الطلب', 'Order items')}</bdi></h4>
          {items[0].restaurantStatus && <StatusBadge status={items[0].restaurantStatus} t={t} />}
        </div>
        <ul>{items.map((item, index) => <li className="total-row" key={index}>
          <span>{item.quantity} × {item.itemName}{item.selectedOptions && <small className="cart-option-label workspace-note">{selectedOptionText(item, t)}</small>}</span>
          <strong>{money(item.lineTotal)}</strong>
        </li>)}</ul>
      </section>)}
      {notes?.trim() && <p className="workspace-note"><strong>{t('ملاحظات الطلب', 'Order notes')}</strong><br />{notes}</p>}
    </section>
    <section className="workspace-detail-section">
      <h3>{t('حساب الطلب', 'Payment summary')}</h3>
      <div className="total-row"><span>{t('إجمالي الأصناف', 'Items subtotal')}</span><span>{money(order.subtotal)}</span></div>
      {!restaurant && <div className="total-row"><span>{t('رسوم التوصيل', 'Delivery fee')}</span><span>{money(order.deliveryFee)}</span></div>}
      {!restaurant && (order.serviceFee ?? 0) > 0 && <div className="total-row"><span>{t('رسوم الخدمة', 'Service fee')}</span><span>{money(order.serviceFee ?? 0)}</span></div>}
      {!restaurant && (order.deliveryDiscount ?? 0) > 0 && <div className="total-row"><span>{t('خصم التوصيل', 'Delivery discount')}</span><span>-{money(order.deliveryDiscount ?? 0)}</span></div>}
      {!restaurant && discount > 0 && <div className="total-row"><span>{t('الخصم', 'Discount')}{order.discountCode && <> · <bdi>{order.discountCode}</bdi></>}</span><span>−{money(discount)}</span></div>}
      <div className="total-row"><strong>{t('الإجمالي', 'Total')}</strong><strong>{money(order.total)}</strong></div>
    </section>
    {(order.deliveryPersonName || order.deliveryPersonPhone) && <CourierContact order={order} t={t} />}
  </article>;
}
