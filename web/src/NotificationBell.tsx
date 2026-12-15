import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { statusLabel, type Translate } from './Orders';
import { statuses, type Order } from './types';
import useAutoRefresh from './useAutoRefresh';
import PushSettings from './PushSettings';
import Icon from './Icon';

type Notification = { id: string; orderId: number; status: Order['status'] | 'OFFER' | 'ANNOUNCEMENT' | 'GENERAL'; createdAt: string; read: boolean; target: 'orders' | 'admin' | 'restaurantOrders' | 'delivery' | 'browse'; titleAr?: string; titleEn?: string; messageAr?: string; messageEn?: string; offerRestaurantId?: string | null };
function visual(status: Notification['status']) {
  switch (status) {
    case 'ACCEPTED': return 'checkCircle';
    case 'OUT_FOR_DELIVERY': return 'truck';
    case 'DELIVERED': return 'checkAll';
    case 'OFFER': return 'gift';
    case 'ANNOUNCEMENT': return 'megaphone';
    case 'PLACED': return 'bag';
    case 'PREPARING': case 'READY': return 'clock';
    default: return 'bell';
  }
}
export default function NotificationBell({ t, storeNames, onOpen, openOnArrival = false }: {
  t: Translate;
  storeNames: ReadonlyMap<string, string>;
  onOpen: (target: Notification['target'], status: Notification['status'], offerRestaurantId?: string | null) => void;
  openOnArrival?: boolean;
}) {
  const [items, setItems] = useState<Notification[]>([]), [open, setOpen] = useState(openOnArrival), [error, setError] = useState('');
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [filter, setFilter] = useState<'all' | 'unread'>('all');
  const request = useRef(0), mutating = useRef(false);
  const alive = useRef(true), panel = useRef<HTMLDivElement>(null);
  async function load() {
    if (mutating.current) return;
    const version = ++request.current;
    try {
      const next = await api<Notification[]>('/notifications', {}, true);
      if (alive.current && version === request.current) {
        setItems(next);
        setError('');
      }
    } catch {
      if (alive.current && version === request.current) setError(t('تعذر تحميل الإشعارات', 'Could not load notifications'));
    } finally { if (alive.current && version === request.current) setLoading(false); }
  }
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
      request.current++;
    };
  }, []);
  useAutoRefresh(load, !busy);
  useEffect(() => {
if (openOnArrival) {
      setOpen(true);
      void load();
    }
}, [openOnArrival]);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!panel.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  async function update(task: () => Promise<void>) {
    if (mutating.current) return;
    mutating.current = true;
    request.current++;
    setBusy(true);
    setError('');
    try { await task(); } catch {
      if (alive.current) setError(t('تعذر تحديث الإشعارات. حاول مرة أخرى.', 'Could not update notifications. Try again.'));
    } finally {
      mutating.current = false;
      if (alive.current) {
        setBusy(false);
        setLoading(false);
      }
    }
  }
  async function select(item: Notification) {
    await update(async () => {
      if (!item.read) await api('/notifications/' + encodeURIComponent(item.id) + '/read', { method: 'PUT' }, true);
      if (!alive.current) return;
      setItems(current => current.map(n => n.id === item.id ? { ...n, read: true } : n));
      if (item.target !== 'browse' || (item.status === 'OFFER' && item.offerRestaurantId)) {
        setOpen(false);
        onOpen(item.target, item.status, item.offerRestaurantId);
      }
    });
  }
  async function readAll() {
    await update(async () => {
      await api('/notifications/read-all', { method: 'PUT' }, true);
      if (alive.current) setItems(current => current.map(n => ({ ...n, read: true })));
    });
  }
  async function removeAll() {
    if (!window.confirm(t('هل تريد حذف جميع الإشعارات؟', 'Delete all notifications?'))) return;
    await update(async () => {
      await api('/notifications', { method: 'DELETE' }, true);
      if (alive.current) setItems([]);
    });
  }
  const unread = items.filter(n => !n.read).length;
  const shown = filter === 'unread' ? items.filter(n => !n.read) : items;
  return <div className="notification-bell" ref={panel}>
    <button
      className="notification-trigger"
      aria-label={t('الإشعارات', 'Notifications') + (unread ? ' (' + unread + ')' : '')}
      aria-expanded={open}
      aria-controls={open ? 'notification-panel' : undefined}
      onClick={() => {
        setOpen(!open);
        if (!open) void load();
      }}
    ><Icon name="bell" />{unread > 0 && <b className="notification-count">{unread > 99 ? '99+' : unread}</b>}</button>
    {open && <section
      id="notification-panel"
      className="notification-panel panel modern-inbox"
      aria-label={t('الإشعارات', 'Notifications')}
    >
      <div className="inbox-heading"><h2>{t('الإشعارات', 'Notifications')}</h2><div className="inbox-actions">
        <button
          type="button"
          aria-label={t('قراءة الكل', 'Mark all as read')}
          title={t('قراءة الكل', 'Mark all as read')}
          disabled={busy || !unread}
          onClick={() => void readAll()}
        ><Icon name="checkAll" size={20} /></button>
        <button
          type="button"
          className="inbox-delete"
          aria-label={t('حذف الكل', 'Delete all')}
          title={t('حذف الكل', 'Delete all')}
          disabled={busy || !items.length}
          onClick={() => void removeAll()}
        ><Icon name="trash" size={20} /></button>
      </div></div>
      <div className="inbox-unread-count" aria-live="polite">{unread} {t('غير مقروء', 'unread')}</div>
      <PushSettings t={t} />
      <div className="inbox-tabs" aria-label={t('تصفية الإشعارات', 'Filter notifications')}>
        <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('الكل', 'All')} ({items.length})</button>
        <button aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>{t('غير مقروء', 'Unread')} ({unread})</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? <p className="muted" role="status">{t('جارٍ تحميل الإشعارات', 'Loading notifications')}</p> : !shown.length && !error ? <div className="inbox-empty"><Icon name="bell" size={28} /><p>{filter === 'unread' ? t('لا توجد إشعارات غير مقروءة', 'No unread notifications') : t('لا توجد إشعارات بعد', 'No notifications yet')}</p></div> : null}
      {shown.map(item => {
        const storeName = item.status === 'OFFER' && item.offerRestaurantId
          ? storeNames.get(item.offerRestaurantId) : undefined;
        const isOrder = statuses.includes(item.status as Order['status']);
        const message = isOrder ? t('طلب', 'Order') + ' #' + item.orderId : t(item.messageAr ?? '', item.messageEn ?? '').trim();
        const orderUpdate = isOrder ? t(item.messageAr ?? '', item.messageEn ?? '').trim() : '';
        return <button
            disabled={busy}
            className={'notification-item inbox-item ' + (!item.read ? 'unread' : '')}
            key={item.id}
            onClick={() => void select(item)}
          >
            <span className="inbox-type-icon"><Icon name={visual(item.status)} size={23} /></span>
            <span className="inbox-copy">
              <strong>{item.titleAr && item.titleEn ? t(item.titleAr, item.titleEn) : isOrder
                ? statusLabel(item.status as Order['status'], t) : t('إشعار', 'Notification')}</strong>
              {storeName && <bdi className="inbox-store-name">{storeName}</bdi>}
              {orderUpdate && <span>{orderUpdate}</span>}
              {message && <span>{message}</span>}
              <small>{new Date(item.createdAt).toLocaleString(t('ar-EG', 'en-EG'), { timeZone: 'Africa/Cairo' })}</small>
            </span>
            {!item.read && <span className="inbox-unread-dot" aria-label={t('غير مقروء', 'Unread')} />}
        </button>;
      })}
    </section>}
  </div>;
}
