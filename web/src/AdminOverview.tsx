import { useEffect, useRef, useState } from 'react';
import Icon, { type IconName } from './Icon';
import { cairoOrderDay } from './orderDates';
import { StatusBadge, type Translate } from './OrderStatus';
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
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const measure = () => setWidth(Math.max(200, element.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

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
  const left = 32, right = width - 12, top = 16, bottom = 164;
  const dayWidth = (right - left) / counts.length;
  const labelInterval = Math.max(1, Math.ceil(21 / dayWidth));
  const y = (count: number) => bottom - (count / (tickCount * tickStep)) * (bottom - top);
  const previousLabel = t('الشهر السابق', 'Previous month');
  const nextLabel = t('الشهر التالي', 'Next month');

  return <section className="panel overview-section" aria-labelledby="overview-chart-title">
    <div className="overview-chart-heading">
      <h2 id="overview-chart-title">{title}</h2>
      <div className="overview-chart-pages">
        <button type="button" className="overview-month-prev" aria-label={previousLabel} title={previousLabel}
          onClick={() => setMonth(value => shiftMonth(value, -1))}><Icon name="chevron" size={18} /></button>
        <strong aria-live="polite">{monthLabel}</strong>
        <button type="button" className="overview-month-next" aria-label={nextLabel} title={nextLabel}
          disabled={month >= currentMonth} onClick={() => setMonth(nextMonth)}><Icon name="chevron" size={18} /></button>
      </div>
    </div>
    <div className="overview-chart" ref={plot}>
      <svg viewBox={`0 0 ${width} 208`} role="img" aria-label={`${title} · ${monthLabel}`} direction="ltr">
        {Array.from({ length: tickCount + 1 }, (_, index) => {
          const count = index * tickStep;
          return <g key={count}>
            <line className="overview-gridline" x1={left} x2={right} y1={y(count)} y2={y(count)} />
            <text x={left - 6} y={y(count)} textAnchor="end" dominantBaseline="middle">{number.format(count)}</text>
          </g>;
        })}
        <path className="overview-axis" d={`M ${left} ${top} V ${bottom} H ${right}`} />
        {counts.map((count, index) => {
          const day = index + 1;
          const x = left + (index + 0.5) * dayWidth;
          return <g key={day}>
            <rect className="overview-bar" x={x - dayWidth * 0.32} y={y(count)}
              width={dayWidth * 0.64} height={bottom - y(count)} rx={2}>
              <title>{`${t('اليوم', 'Day')} ${number.format(day)} · ${number.format(count)} ${t('طلب', 'orders')}`}</title>
            </rect>
            {index % labelInterval === 0 &&
              <text x={x} y={bottom + 17} textAnchor="middle">{number.format(day)}</text>}
          </g>;
        })}
        <text x={(left + right) / 2} y={201} textAnchor="middle">{t('يوم الشهر', 'Day of month')}</text>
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
  const number = new Intl.NumberFormat(t('ar-EG', 'en-EG'));
  const metrics: Array<{ icon: IconName; label: string; value: string; detail?: string }> = [
    { icon: 'orders', label: t('الطلبات الجديدة', 'Orders placed'), value: number.format(placed.length) },
    { icon: 'checkCircle', label: t('قيمة الطلبات المسلمة', 'Delivered order value'), value: money(deliveredValue) },
    { icon: 'bag', label: t('الربح', 'Profit'), value: money(profit),
      detail: t('التوصيل بعد خصم التوصيل + رسوم الخدمة', 'Delivery after delivery discounts + service fees') },
  ];

  return <div className="admin-overview">
    <div className="panel overview-range">
      <h2><Icon name="clock" size={20} />{t('الفترة الزمنية', 'Date range')}</h2>
      <div className="overview-range-fields">
        <label>{t('تاريخ البداية', 'Start date')}<input type="date" value={start} onChange={event => setStart(event.target.value)} /></label>
        <label>{t('تاريخ النهاية', 'End date')}<input type="date" value={end} onChange={event => setEnd(event.target.value)} /></label>
      </div>
    </div>
    {!valid ? <p className="alert" role="alert">{t('اختر تاريخ البداية وتاريخ النهاية في اليوم نفسه أو بعده.', 'Choose a start date and an end date on or after it.')}</p> : <>
      <dl className="overview-totals">
        {metrics.map(({ icon, label, value, detail }) => <div className="overview-metric" key={icon}>
          <dt><span><Icon name={icon} size={20} /></span>{label}</dt>
          <dd><bdi>{value}</bdi>{detail && <small>{detail}</small>}</dd>
        </div>)}
      </dl>
      {orders.some(order => order.status === 'DELIVERED' && !order.deliveredAt) &&
        <p className="muted overview-note">{t('الطلبات القديمة التي ليس لها تاريخ تسليم غير محسوبة ضمن القيمة والربح.', 'Older orders without a delivery date are excluded from delivered value and profit.')}</p>}
      <section className="panel overview-section" aria-labelledby="overview-status-title">
        <h2 id="overview-status-title">{t('الطلبات حسب الحالة', 'Orders by status')}</h2>
        <dl className="overview-statuses">
          <div className="overview-status-count overview-status-total"><dt>{t('الكل', 'All')}</dt><dd>{number.format(placed.length)}</dd></div>
          {statuses.map(status => <div className="overview-status-count" key={status}>
            <dt><StatusBadge status={status} t={t} /></dt>
            <dd>{number.format(counts.get(status) ?? 0)}</dd>
          </div>)}
        </dl>
      </section>
    </>}
    <MonthlyOrdersChart orders={datedOrders} today={today} t={t} />
  </div>;
}
