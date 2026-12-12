import { orderingNoticeAr, orderingNoticeEn } from './orderingHours';
import Announcement from './Announcement';
import type { Translate } from './OrderStatus';

export default function OrderingNotice({ open, t }: { open: boolean; t: Translate }) {
  if (open) return null;
  return <Announcement
    title={t('الطلبات متوقفة مؤقتاً', 'Ordering temporarily paused')}
    message={t(orderingNoticeAr, orderingNoticeEn)}
    t={t}
  />;
}
