import { useEffect, useState } from 'react';
import { api } from './api';
import Icon from './Icon';
import { orderingNoticeAr, orderingNoticeEn } from './orderingHours';
import type { Translate } from './Orders';

export default function OrderingNotice({ t }: { t: Translate }) {
  const [phone, setPhone] = useState('');
  useEffect(() => {
    let active = true;
    void api<{ supportPhone: string }>('/settings').then(settings => {
      if (active) setPhone(settings.supportPhone.replace(/[^+0-9]/g, ''));
    }).catch(() => { /* The notice remains visible while the support number is unavailable. */ });
    return () => { active = false; };
  }, []);

  return <aside className="home-announcement critical-announcement" role="status">
    <Icon name="clock" size={20} />
    <div className="critical-announcement-copy">
      <strong>{t('الطلبات متوقفة مؤقتاً', 'Ordering temporarily paused')}</strong>
      <p>{t(orderingNoticeAr, orderingNoticeEn)}</p>
      {phone && <a href={`tel:${phone}`}>{t('اتصل بالدعم', 'Call support')}</a>}
    </div>
  </aside>;
}
