import { useEffect, useState } from 'react';
import Icon from './Icon';
import { auth } from './api';
import { disablePush, enablePush, pushEnabled, pushPermission, pushSupported } from './push';
import type { Translate } from './Orders';
import { pushChangeEvent } from './pushPreference';

export default function PushSettings({ t, manage = false }: { t: Translate; manage?: boolean }) {
  const uid = auth?.currentUser?.uid || '';
  const [supported, setSupported] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(() => pushEnabled(uid)), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const available = await pushSupported();
        if (!alive) return;
        setSupported(available);
        if (available) await pushPermission();
        if (!alive) return;
        if (available && pushEnabled(uid)) {
          await enablePush(uid, false);
          if (alive) {
            setEnabled(true);
            setError('');
          }
        } else setEnabled(false);
      } catch {
        if (alive) setError(t('تعذر توصيل الإشعارات. حاول مرة أخرى.', 'Could not connect notifications. Try again.'));
      }
    };
    void refresh();
    window.addEventListener('focus', refresh);
    const sync = () => { setEnabled(pushEnabled(uid)); };
    window.addEventListener(pushChangeEvent, sync);
    return () => {
      alive = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener(pushChangeEvent, sync);
    };
  }, [uid]);
  async function toggle() {
    setBusy(true); setError('');
    try {
      if (enabled) await disablePush(); else await enablePush(uid);
      setEnabled(!enabled);
    }
    catch (e) {
      setError(e instanceof Error ? e.message : t('تعذر تفعيل الإشعارات', 'Could not enable notifications'));
    }
    finally { setBusy(false); }
  }
  if (supported === null) return null;
  if (enabled) return manage ? <div className="notification-enable-banner"><Icon name="bell" /><div><strong>{t('الإشعارات مفعّلة', 'Notifications enabled')}</strong>{error && <p role="alert">{error}</p>}</div><button disabled={busy} onClick={() => void toggle()}>{t('إيقاف', 'Disable')}</button></div> : null;
  return <div className="notification-enable-banner">
    <Icon name="bell" size={24} />
    <div><strong>{t('ابق على اطلاع', 'Stay updated')}</strong><p>{t('استقبل تحديثات الطلبات والعروض حتى عند إغلاق كابيندا.', 'Get order updates and offers even when Kapinda is closed.')}</p>
      {supported === false ? <p>{t('استخدم متصفحاً يدعم الإشعارات، وعلى آيفون أضف كابيندا إلى الشاشة الرئيسية.', 'Use a supported browser; on iPhone add Kapinda to your Home Screen.')}</p> : null}
      {error && <p role="alert">{error}</p>}</div>
    {supported && <button className="primary" disabled={busy} onClick={() => void toggle()}>{busy ? t('جارٍ التفعيل', 'Enabling') : t('تفعيل', 'Enable')}</button>}
  </div>;
}
