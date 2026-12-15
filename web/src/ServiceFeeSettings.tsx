import SettingsCardHeading from './SettingsCardHeading';
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Translate } from './OrderStatus';

export type ServiceFee = { mode: 'FREE' | 'FIXED' | 'PERCENTAGE'; amount: number };
export const loadServiceFee = () => api<ServiceFee>('/service-fee', { cache: 'no-store' });

export default function ServiceFeeSettings({ t }: { t: Translate }) {
  const [settings, setSettings] = useState<ServiceFee>();
  const [feedback, setFeedback] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let mounted = true;
    loadServiceFee().then(value => { if (mounted) setSettings(value); })
      .catch(() => { if (mounted) setLoadFailed(true); });
    return () => { mounted = false; };
  }, [attempt]);

  return <form className="panel form settings-card" onSubmit={async event => {
    event.preventDefault();
    if (!settings || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      setSettings(await api<ServiceFee>('/admin/service-fee', { method: 'PUT', body: JSON.stringify(settings) }, true));
      setFeedback(t('تم حفظ رسوم الخدمة', 'Service fee saved'));
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : t('تعذر حفظ رسوم الخدمة', 'Could not save the service fee'));
    } finally {
      setBusy(false);
    }
  }}>
    <SettingsCardHeading icon="orders" title={t('رسوم الخدمة', 'Service fee')} />
    {settings ? <>
      <label>{t('طريقة الحساب', 'Fee type')}<select disabled={busy} value={settings.mode} onChange={event =>
        setSettings({ mode: event.target.value as ServiceFee['mode'], amount: 0 })}>
        <option value="FREE">{t('مجانية', 'Free')}</option>
        <option value="FIXED">{t('مبلغ ثابت', 'Fixed amount')}</option>
        <option value="PERCENTAGE">{t('نسبة مئوية', 'Percentage')}</option>
      </select></label>
      {settings.mode !== 'FREE' && <label>{settings.mode === 'FIXED' ? t('المبلغ بالجنيه', 'Amount in EGP') : t('النسبة بعد خصومات المطاعم', 'Percentage after restaurant discounts')}
        <input type="number" min="0" max={settings.mode === 'PERCENTAGE' ? 100 : 2147483647} required disabled={busy}
          value={settings.amount} onChange={event => setSettings({ ...settings, amount: Number(event.target.value) })} />
      </label>}
      <button className="primary" disabled={busy}>{t('حفظ رسوم الخدمة', 'Save service fee')}</button>
    </> : loadFailed ? <>
      <p role="alert">{t('تعذر تحميل رسوم الخدمة', 'Could not load the service fee')}</p>
      <button type="button" onClick={() => { setLoadFailed(false); retry(value => value + 1); }}>{t('إعادة المحاولة', 'Retry')}</button>
    </> : <p role="status">{t('جارٍ تحميل رسوم الخدمة', 'Loading the service fee')}</p>}
    {feedback && <p role="status">{feedback}</p>}
  </form>;
}
