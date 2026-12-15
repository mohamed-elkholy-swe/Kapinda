import { useLocalizedOrders } from './useLocalizedOrders';
import { selectedOptionText } from './orderOptionSummary';
import { useEffect, useRef, useState } from 'react';
import { api, auth } from './api';
import { requestAccountHistory, type AccountHistory } from './accountHistory';
import Icon from './Icon';
import { CourierContact, RestaurantProgress, orderDestination } from './OrderWorkspace';
import { statusLabel, activeOrder, StatusBadge, type Translate } from './OrderStatus';
import type { Order } from './types';
import useAutoRefresh from './useAutoRefresh';
import useHistoryState from './useHistoryState';
import useOrderFavorites from './useOrderFavorites';
import './customer-orders.css';

export { statusLabel, activeOrder, StatusBadge } from './OrderStatus';
export type { Translate } from './OrderStatus';

const trackerSteps = ['PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const trackerStage: Record<Order['status'], number> = {
  PLACED: 0, ACCEPTED: 0, PREPARING: 1, READY: 1, OUT_FOR_DELIVERY: 2, DELIVERED: 3, CANCELLED: -1,
};

function CancellationNotice({ order, t }: { order: Order; t: Translate }) {
  return <div className="cancelled-note">
    <p>{t('تم إلغاء الطلب. تواصل معنا لو محتاج مساعدة.', 'This order was cancelled. Contact us if you need help.')}</p>
    {order.cancellationReason && <p><strong>{t('سبب الإلغاء', 'Cancellation reason')}</strong><br /><bdi>{order.cancellationReason}</bdi></p>}
  </div>;
}

function Tracker({ order, t }: { order: Order; t: Translate }) {
  if (order.status === 'CANCELLED') return <CancellationNotice order={order} t={t} />;
  const stage = trackerStage[order.status];
  return <ol className="customer-order-tracker" aria-label={t('مراحل الطلب', 'Order progress')}>
    {trackerSteps.map((step, index) => <li key={step}
      className={index < stage ? 'completed' : index === stage ? 'current' : undefined}
      aria-current={index === stage ? 'step' : undefined}>
      <span className="tracker-dot" aria-hidden="true">{index < stage ? '✓' : null}</span>
      <span>{statusLabel(step, t)}</span>
    </li>)}
  </ol>;
}

function OrderTime({ order, t }: { order: Order; t: Translate }) {
  return <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString(t('ar-EG', 'en-EG'), {
    timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })}</time>;
}

function Details({ order, t, money }: { order: Order; t: Translate; money: (n: number) => string }) {
  const { map, notes } = orderDestination(order);
  const address = order.customerAddress?.trim();
  const area = order.area?.trim();
  const locationNotes = order.locationNotes?.trim();
  const discount = order.subtotal + order.deliveryFee + (order.serviceFee ?? 0) - (order.deliveryDiscount ?? 0) - order.total;
  return <article className="panel customer-order-details">
    <div className="customer-order-detail-status"><OrderTime order={order} t={t} /><StatusBadge status={order.status} t={t} /></div>
    {order.status === 'CANCELLED' ? <CancellationNotice order={order} t={t} /> : <CourierContact order={order} t={t} compact />}
    <section className="customer-order-address" aria-labelledby="customer-order-address-title">
      <div className="customer-order-address-main">
        <span className="customer-order-icon"><Icon name="pin" size={20} /></span>
        <div className="customer-order-address-copy">
          <h3 id="customer-order-address-title">{t('عنوان التوصيل', 'Delivery address')}</h3>
          {area && area !== address && <p><bdi>{area}</bdi></p>}
          {address && <p className="customer-order-address-street" dir="auto">{address}</p>}
          {!address && !area && !map && <p className="muted">{t('العنوان غير متاح', 'Address unavailable')}</p>}
          {locationNotes && <p className="customer-order-address-street muted">
            <strong>{t('ملاحظات الموقع', 'Location notes')}</strong> <bdi>{locationNotes}</bdi>
          </p>}
        </div>
      </div>
      {map && <a className="customer-order-map-link" href={map} target="_blank" rel="noreferrer">
        {t('فتح الخريطة', 'Open map')}
      </a>}
    </section>
    {order.status !== 'CANCELLED' && <RestaurantProgress order={order} t={t} />}
    {notes && <p className="order-notes"><strong>{t('ملاحظات الطلب', 'Order notes')}</strong> {notes}</p>}
    <section aria-label={t('إيصال الطلب', 'Order receipt')}>
      <ul className="customer-order-items">
        {order.items.map((item, index) => <li className="total-row" key={index}>
          <div><strong>{item.itemName} <bdi>×{item.quantity}</bdi></strong>
            {item.restaurantName && <small><bdi>{item.restaurantName}</bdi></small>}
            {item.selectedOptions && <small>{selectedOptionText(item, t)}</small>}
          </div>
          <span>{money(item.lineTotal)}</span>
        </li>)}
      </ul>
      <div className="total-row"><span>{t('المجموع الفرعي', 'Subtotal')}</span><span>{money(order.subtotal)}</span></div>
      <div className="total-row"><span>{t('رسوم التوصيل', 'Delivery fee')}</span><span>{money(order.deliveryFee)}</span></div>
      {(order.serviceFee ?? 0) > 0 && <div className="total-row"><span>{t('رسوم الخدمة', 'Service fee')}</span><span>{money(order.serviceFee ?? 0)}</span></div>}
        {(order.deliveryDiscount ?? 0) > 0 && <div className="total-row"><span>{t('خصم التوصيل', 'Delivery discount')}</span><span>-{money(order.deliveryDiscount ?? 0)}</span></div>}
        {discount > 0 && <div className="total-row"><span>{t('الخصم', 'Discount')}</span><span>−{money(discount)}</span></div>}
      <div className="total-row customer-order-total"><strong>{t('الإجمالي', 'Total')}</strong><strong>{money(order.total)}</strong></div>
      <p className="muted">{t('الدفع نقداً عند الاستلام', 'Cash on delivery')}</p>
    </section>
  </article>;
}

type Props = { accountUid: string; t: Translate; money: (n: number) => string; onBack?: () => void; onBrowse: () => void };

export default function Orders({ accountUid, t, money, onBrowse, onBack }: Props) {
  const [savedOrders, setOrders] = useState<Order[]>([]);
  const orders = useLocalizedOrders(savedOrders);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [orderId, setOrderId] = useHistoryState<string>('orderId', '');
  const [phone, setPhone] = useState('');
  const requestVersion = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const { favorites, toggle, busy, error: favoriteError, reload: reloadFavorites } = useOrderFavorites(accountUid);
  const selected = orders.find(order => order.id === orderId);

  async function load(quiet = false) {
    const version = ++requestVersion.current;
    if (!quiet) {
      setOrders([]);
      setError('');
      setLoading(true);
    }
    try {
      const next = await requestAccountHistory(accountUid, () => api<AccountHistory>('/account/me/orders', {}, true), () => auth?.currentUser?.uid || null);
      if (version === requestVersion.current) {
        setOrders(next);
        setError('');
      }
    } catch (e) {
      if (version === requestVersion.current && !quiet) setError(e instanceof Error ? e.message : t('تعذّر تحميل الطلبات', 'Could not load orders'));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }

  useEffect(() => {
    setFilter('all');
    void load();
    let alive = true;
    void api<{ supportPhone: string }>('/settings').then(settings => {
      if (alive) setPhone(settings.supportPhone);
    }).catch(() => {});
    return () => {
      alive = false;
      requestVersion.current++;
    };
  }, [accountUid]);

  useEffect(() => {
    heading.current?.focus();
  }, [orderId]);

  useAutoRefresh(() => Promise.all([load(true), reloadFavorites()]), !loading);
  const matches = (order: Order, key: string) => key === 'all'
    || (key === 'favorites' ? favorites.includes(order.id) : key === 'active' ? activeOrder(order) : !activeOrder(order));
  const filtered = orders.filter(order => matches(order, filter));
  const support = phone.replace(/[^+0-9]/g, '');

  return <section className="page orders-page customer-orders">
    <div className="section-heading"><div>
      {(orderId || onBack) && <button type="button" className="text-button citrus-orders-back"
        onClick={orderId ? () => setOrderId('') : onBack}>
        <Icon name="arrow" size={18} />{orderId ? t('طلباتي', 'My orders') : t('حسابي', 'My account')}
      </button>}
      <h1 ref={heading} tabIndex={-1}>{orderId
        ? selected ? t('طلب', 'Order') + ' #' + selected.id : t('تفاصيل الطلب', 'Order details')
        : t('طلباتي', 'My orders')}</h1>
    </div></div>

    {!orderId && <div className="categories">{[
      ['all', t('كل طلباتي', 'All my orders')], ['active', t('جاري التنفيذ', 'In progress')],
      ['favorites', t('المفضلة', 'Favorites')], ['past', t('طلبات سابقة', 'Past orders')],
    ].map(([key, label]) => <button type="button" className={filter === key ? 'chosen' : ''} key={key} onClick={() => setFilter(key)}>
      {label}<span className="count-pill">{loading ? '–' : orders.filter(order => matches(order, key)).length}</span>
    </button>)}</div>}
    {!orderId && favoriteError && <p className="alert" role="alert">{t('تعذّر تحديث الطلبات المفضلة.', 'Could not update favorite orders.')}</p>}
    {error && <p className="alert" role="alert">{error} <button type="button" onClick={() => void load()}>{t('إعادة المحاولة', 'Retry')}</button></p>}
    {loading && <div className="empty" role="status">{t('جاري تحميل الطلبات…', 'Loading your orders…')}</div>}

    {!loading && !error && (orderId
      ? selected ? <Details order={selected} t={t} money={money} /> : <p className="empty">{t('الطلب غير متاح.', 'This order is unavailable.')}</p>
      : filtered.length ? <div className="order-cards customer-order-cards">{filtered.map(order => {
        const kitchens = [...new Set(order.items.map(item => item.restaurantName?.trim()).filter(Boolean))];
        const labels = kitchens.length ? kitchens : order.items.map(item => item.itemName);
        const quantity = order.items.reduce((count, item) => count + item.quantity, 0);
        const favorite = favorites.includes(order.id);
        const favoriteLabel = favorite ? t('إزالة من المفضلة', 'Remove from favorites') : t('إضافة إلى المفضلة', 'Add to favorites');
        return <article className="history-card customer-order-card" key={order.id}>
          <header className="customer-order-card-head">
            <div><h2>{t('طلب', 'Order')} <bdi>#{order.id}</bdi></h2><OrderTime order={order} t={t} /></div>
            <button type="button" className={`order-favorite-button ${favorite ? 'saved' : ''}`}
              aria-pressed={favorite} aria-label={favoriteLabel} title={favoriteLabel}
              disabled={busy} onClick={() => void toggle(order.id)}><Icon name="heart" size={20} /></button>
          </header>
          <div className="customer-order-store">
            <span className="customer-order-icon"><Icon name="bag" size={20} /></span>
            <div><h3>{labels.map((label, index) => <bdi className="customer-order-store-name" key={index}>{label}</bdi>)}</h3>
              <small>{t(`${quantity} صنف`, quantity === 1 ? '1 item' : `${quantity} items`)}</small></div>
            <StatusBadge status={order.status} t={t} />
          </div>
          <Tracker order={order} t={t} />
          {order.status !== 'CANCELLED' && <CourierContact order={order} t={t} compact />}
          <div className="customer-order-card-bottom">
            <strong>{money(order.total)}</strong>
            <button type="button" className="primary" onClick={() => setOrderId(order.id)}>
              {t('عرض التفاصيل', 'View details')}<Icon name="arrow" size={18} />
            </button>
          </div>
        </article>;
      })}</div> : <div className="empty illustrated-empty">
        <Icon name={filter === 'favorites' ? 'heart' : 'orders'} size={32} />
        <h2>{filter === 'favorites' ? t('لا توجد طلبات مفضلة', 'No favorite orders yet') : t('لا توجد طلبات هنا', 'No orders here yet')}</h2>
        <button type="button" className="primary" onClick={filter === 'all' ? onBrowse : () => setFilter('all')}>
          {filter === 'all' ? t('تصفح المطاعم', 'Explore restaurants') : t('عرض كل الطلبات', 'View all orders')}
        </button>
      </div>)}

    {support && <div className="order-support-banner"><Icon name="phone" /><div>
      <strong>{t('تحتاج مساعدة في طلبك؟', 'Need help with your order?')}</strong>
    </div><a className="call-button" href={`tel:${support}`}>{t('اتصل بالدعم', 'Call support')} <bdi>{phone}</bdi></a></div>}
  </section>;
}
