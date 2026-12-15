import useAutoRefresh from './useAutoRefresh';
import useHistoryState from './useHistoryState';
import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { type Translate } from './Orders';
import OrderWorkspace from './OrderWorkspace';
import OrderCancellation from './OrderCancellation';
import type { Order } from './types';
type Task = { assignedToMe: boolean; assignedToOther: boolean; canClaim: boolean; canUpdate: boolean; order: Order };
export default function Delivery({ t, money, supervisor = false, canCancel, profileComplete, initialOrderId, onOrderOpened, onCompleteProfile }: {
  t: Translate; money: (n: number) => string; supervisor?: boolean; canCancel: boolean; profileComplete: boolean;
  initialOrderId: string; onOrderOpened: () => void; onCompleteProfile: (id: string) => void;
}) {
  const [tasks, setTasks] = useState<Task[]>([]), [tab, setTab] = useHistoryState<string>('deliveries', 'all');
  const [, setStaffOrder] = useHistoryState('staffOrder', '');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const requestVersion = useRef(0);
  async function load() {
    const version = ++requestVersion.current;
    const next = await api<Task[]>(supervisor ? '/delivery/orders/all' : '/delivery/orders', {}, true);
    if (version === requestVersion.current) setTasks(next);
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed'); } finally { setBusy(false); }
  }
  useEffect(() => {
    setTasks([]);
    void run(load);
    return () => { requestVersion.current++; };
  }, [supervisor]);
  useAutoRefresh(load, !busy);
  const visible = tasks.filter(task => tab === 'all' ? true : tab === 'available' ? !task.assignedToMe && !task.assignedToOther && ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'].includes(task.order.status) : tab === 'mine' ? (supervisor || task.assignedToMe) && !task.canClaim && !['DELIVERED', 'CANCELLED'].includes(task.order.status) : (supervisor || task.assignedToMe) && ['DELIVERED', 'CANCELLED'].includes(task.order.status));
  return <section className="page delivery-page"><div className="section-heading"><div><span className="eyebrow">{t('مساحة التوصيل', 'DELIVERY WORKSPACE')}</span><h1>{supervisor ? t('إدارة كل التوصيلات', 'Delivery management') : t('طلبات التوصيل', 'Delivery orders')}</h1><p className="muted">{t('تابع الطلبات الجديدة واستلمها لما تكون جاهزة.', 'Follow new orders. Collect when ready.')}</p></div></div><div className="categories">{[['all', t('كل الطلبات', 'All orders')], ['available', t('طلبات متاحة', 'Available')], ['mine', supervisor ? t('كل التوصيلات الحالية', 'All active deliveries') : t('توصيلاتي الحالية', 'My deliveries')], ['history', t('سجل التوصيلات', 'Completed')]].map(([key, label]) => <button key={key} className={tab === key ? 'chosen' : ''} onClick={() => { setStaffOrder(''); setTab(key); }}>{label}</button>)}</div>{error && <p className="alert" role="alert">{error}</p>}{busy && !tasks.length && <p role="status">{t('جاري تحميل الطلبات…', 'Loading deliveries…')}</p>}<OrderWorkspace
    initialOrderId={initialOrderId}
    onInitialOrderHandled={onOrderOpened}
    orders={visible.map(task => task.order)}
    navigate={order => tasks.some(task => task.order.id === order.id && task.assignedToMe && task.canUpdate)}
    t={t}
    money={money}
    action={order => {
      const task = tasks.find(task => task.order.id === order.id);
      if (task?.canClaim && !supervisor && !profileComplete) return <button onClick={() => onCompleteProfile(order.id)}>{t('أكمل ملفك الشخصي', 'Complete profile')}</button>;
      if (task?.canClaim) return <button
        className="primary"
        disabled={busy}
        onClick={() => void run(async () => {
          await api('/delivery/orders/' + order.id + '/claim', { method: 'POST' }, true);
          await load();
          setTab('mine');
        })}
      >{t('استلام الطلب', 'Take order')}</button>;
      if (task?.canUpdate && ['READY', 'OUT_FOR_DELIVERY'].includes(order.status)) return <>
        <button
        className="primary"
        disabled={busy}
        onClick={() => void run(async () => {
          await api('/delivery/orders/' + order.id + '/status?status=' + (order.status === 'READY' ? 'OUT_FOR_DELIVERY' : 'DELIVERED'), { method: 'PUT' }, true);
          await load();
          if (order.status === 'OUT_FOR_DELIVERY' && tab === 'mine') setTab('history');
        })}
      >{order.status === 'READY' ? t('خرجت للتوصيل', 'Confirm pickup') : t('تم التوصيل', 'Mark delivered')}</button>
        {canCancel && <OrderCancellation key={order.id} orderId={order.id} t={t}
          endpoint={`/delivery/orders/${order.id}/cancel`} disabled={busy}
          onCancelled={() => void run(async () => {
            if (tab === 'mine') setTab('history');
            await load();
          })} />}
      </>;
      return <small className="muted">{['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status) ? t('في انتظار المطعم', 'Waiting for restaurant') : t('للعرض فقط', 'View only')}</small>;
    }}
  /></section>;
}
