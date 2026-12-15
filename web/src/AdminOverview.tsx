import { useState } from 'react';
import Icon from './Icon';
import { cairoOrderDay } from './orderDates';
import { statusLabel, type Translate } from './OrderStatus';
import { statuses, type Order } from './types';
import './admin-overview.css';

function shiftMonth(month: string, offset: number) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

function MonthlyOrdersChart({ orders, today, t }: {
  orders: { date: string }[];
  today: string;
  t: Translate;
}) {
  const currentMonth = today.slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const nextMonth = shiftMonth(month, 1);
  const lastDay = new Date(nextMonth + '-01T00:00:00Z');
  lastDay.setUTCDate(0);
  const counts = Array<number>(lastDay.getUTCDate()).fill(0);
  for (const { date } of orders) {
    if (date.startsWith(month + '-')) counts[Number(date.slice(-2)) - 1]++;
  }

  const locale = t('ar-EG', 'en-EG');
  const number = new Intl.NumberFormat(locale);
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(month + '-01T00:00:00Z'));
  const title = t('الطلبات حسب يوم الشهر', 'Orders placed by day');
  const largestCount = Math.max(...counts);
  const tickStep = Math.max(1, Math.ceil(largestCount / 5));
  const tickCount = Math.max(1, Math.ceil(largestCount / tickStep));
  const left = 64, right = 828, top = 18, bottom = 205;
  const dayWidth = (right - left) / counts.length;
  const y = (count: number) => bottom - (count / (tickCount * tickStep)) * (bottom - top);

  return <section className="panel overview-section">
    <h2>{title}</h2>
    <div className="overview-chart-pages">
      <button type="button" onClick={() => setMonth(value => shiftMonth(value, -1))}>{t('الشهر السابق', 'Previous month')}</button>
      <strong aria-live="polite">{monthLabel}</strong>
      <button type="button" disabled={month >= currentMonth} onClick={() => setMonth(nextMonth)}>{t('الشهر التالي', 'Next month')}</button>
    </div>
    <div className="overview-chart" tabIndex={0} aria-label={title}>
      <svg viewBox="0 0 850 255" role="img" aria-label={title + ' · ' + monthLabel} direction="ltr">
        {Array.from({ length: tickCount + 1 }, (_, index) => {
          const count = index * tickStep;
          return <g key={count}>
            <line className="overview-gridline" x1={left} x2={right} y1={y(count)} y2={y(count)} />
            <text x={left - 8} y={y(count)} textAnchor="end" dominantBaseline="middle">{number.format(count)}</text>
          </g>;
        })}
        <path className="overview-axis" d={`M ${left} ${top} V ${bottom} H ${right}`} />
        {counts.map((count, index) => {
          const day = index + 1;
          const x = left + (index + 0.5) * dayWidth;
          return <g key={day}>
            <rect className="overview-bar" x={x - dayWidth * 0.3} y={y(count)}
              width={dayWidth * 0.6} height={bottom - y(count)}>
              <title>{`${t('اليوم', 'Day')} ${number.format(day)} · ${t('الطلبات', 'Orders')} ${number.format(count)}`}</title>
            </rect>
            <text x={x} y={bottom + 17} textAnchor="middle">{number.format(day)}</text>
          </g>;
        })}
        <text x={(left + right) / 2} y={248} textAnchor="middle">{t('يوم الشهر', 'Day of month')}</text>
        <text x={15} y={(top + bottom) / 2} textAnchor="middle" transform={`rotate(-90 15 ${(top + bottom) / 2})`}>
          {t('عدد الطلبات', 'Order count')}
        </text>
      </svg>
    </div>
  </section>;
}

export default function AdminOverview({ orders, t, money }: {
  orders: Order[];
  t: Translate;
  money: (value: number) => string;
}) {
  const today = cairoOrderDay(new Date());
  const [start, setStart] = useState(() => today.slice(0, 7) + '-01');
  const [end, setEnd] = useState(today);
  const valid = Boolean(start && end && start <= end);
  const inRange = (date: string) => date >= start && date <= end;
  const datedOrders = orders.map(order => ({ order, date: cairoOrderDay(order.createdAt) }));
  const placed = valid ? datedOrders.filter(({ date }) => inRange(date)) : [];
  const delivered = valid ? orders.filter(order =>
    order.status === 'DELIVERED' && order.deliveredAt && inRange(cairoOrderDay(order.deliveredAt))) : [];
  const counts = new Map<Order['status'], number>();
  for (const { order } of placed) {
    counts.set(order.status, (counts.get(order.status) ?? 0) + 1);
  }
  const deliveredValue = delivered.reduce((total, order) => total + order.total, 0);
  const profit = delivered.reduce((total, order) => total + order.deliveryFee - (order.deliveryDiscount ?? 0) + (order.serviceFee ?? 0), 0);

  return <div className="admin-overview">
    <div className="panel overview-range">
      <label>{t('تاريخ البداية', 'Start date')}<input type="date" value={start} onChange={event => setStart(event.target.value)} /></label>
      <label>{t('تاريخ النهاية', 'End date')}<input type="date" value={end} onChange={event => setEnd(event.target.value)} /></label>
    </div>
    {!valid ? <p role="alert">{t('اختر تاريخ بداية وتاريخ نهاية يوافقه أو يليه.', 'Choose a start date and an end date on or after it.')}</p> : <>
      <div className="stats-grid overview-totals">
        <article className="stat-card stat-0"><Icon name="orders" /><span>{t('الطلبات الجديدة', 'Orders placed')}</span><strong>{placed.length}</strong></article>
        <article className="stat-card stat-1"><Icon name="checkCircle" /><span>{t('قيمة الطلبات المسلمة', 'Delivered order value')}</span><strong>{money(deliveredValue)}</strong></article>
        <article className="stat-card stat-2"><Icon name="bag" /><span>{t('الربح', 'Profit')}</span><strong>{money(profit)}</strong><small>{t('التوصيل بعد خصم التوصيل + رسوم الخدمة', 'Delivery after delivery discounts + service fees')}</small></article>
      </div>
      {orders.some(order => order.status === 'DELIVERED' && !order.deliveredAt) &&
        <p className="muted">{t('الطلبات القديمة بدون تاريخ تسليم مستبعدة من إجماليات التسليم والربح.', 'Older orders without a delivery date are excluded from delivered value and profit.')}</p>}
      <section className="panel overview-section">
        <h2>{t('الطلبات حسب الحالة', 'Orders by status')}</h2>
        <div className="overview-statuses">{(['all', ...statuses] as const).map(value =>
          <span className="overview-status-count" key={value}>
            {value === 'all' ? t('الكل', 'All') : statusLabel(value, t)} <strong>{value === 'all' ? placed.length : counts.get(value) ?? 0}</strong>
          </span>)}</div>
      </section>
    </>}
    <MonthlyOrdersChart orders={datedOrders} today={today} t={t} />
  </div>;
}
