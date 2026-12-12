import { useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';
import type { HomeSettings } from './HomeSettings';
import type { Restaurant } from './types';

const blank = { kind: 'OFFER', titleAr: '', titleEn: '', messageAr: '', messageEn: '', restaurantId: '' };
export default function NotificationComposer({ t, restaurants, onPublished, homeBlocked = false, onPublishing }: { t: Translate; restaurants: Restaurant[]; onPublished?: (settings: HomeSettings) => void; homeBlocked?: boolean; onPublishing?: (busy: boolean) => void }) {
  const [draft, setDraft] = useState(blank), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const isOffer = draft.kind === "OFFER", isAlert = draft.kind === "ALERT";
  const blocked = homeBlocked && (isOffer || isAlert);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy || blocked || !window.confirm(t('إرسال هذا الإشعار إلى جميع العملاء النشطين؟', 'Send this notification to all active customers?'))) return;
    setBusy(true); onPublishing?.(true); setError(''); setNotice('');
    try {
      const result = await api<{ recipients: number; homeSettings: HomeSettings | null }>('/admin/notifications', { method: 'POST', body: JSON.stringify({ ...draft, restaurantId: isOffer ? (draft.restaurantId || null) : null }) }, true);
      setNotice(t('تم إرسال الإشعار إلى صندوق إشعارات', 'Notification added to inboxes of') + ' ' + result.recipients + ' ' + t('عميل', 'customers'));
      if (result.homeSettings) onPublished?.(result.homeSettings);
      setDraft(blank);
    } catch (e) { setError(e instanceof Error ? e.message : t('تعذر إرسال الإشعار', 'Could not send notification')); }
    finally {
      setBusy(false);
      onPublishing?.(false);
    }
  }
  return <form className="panel form" onSubmit={send}>
    <h2>{t('إرسال إشعار للعملاء', 'Send customer notification')}</h2>
    <p className="muted">{t('يصل الإشعار لجميع العملاء النشطين، ويظهر على الأجهزة التي فعّلت الإشعارات.', 'All active customers receive an inbox notification; enabled devices also receive a push notification.')}</p>
    <fieldset disabled={busy} className="notification-compose-fields">
      <label>{t('النوع', 'Type')}<select
        value={draft.kind}
        onChange={e => setDraft({ ...draft, kind: e.target.value, restaurantId: e.target.value === "OFFER" ? draft.restaurantId : "" })}
      ><option value="OFFER">{t('عرض', 'Offer')}</option><option value="GENERAL">{t('رسالة عامة', 'General message')}</option><option value="ALERT">{t('تنبيه', 'Alert')}</option></select></label>
      {isOffer && <label>{t('المطعم (اختياري)', 'Restaurant (optional)')}<select value={draft.restaurantId} onChange={e => setDraft({ ...draft, restaurantId: e.target.value })}><option value="">{t('عرض عام', 'Generic offer')}</option>{draft.restaurantId && !restaurants.some(r => r.id === draft.restaurantId) && <option value={draft.restaurantId}>{t('المطعم غير متاح', 'Unavailable restaurant')}</option>}{restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      <p className="muted">{isOffer ? t('سيظهر العرض أيضاً في قسم العروض بالصفحة الرئيسية.', 'Also publishes this offer in Home → Offers & special deals.') : isAlert ? t('ستحل الرسالة محل التنبيه الحالي أعلى الصفحة الرئيسية.', 'The message replaces the current alert at the top of Home.') : t('إشعار فقط دون تغيير الصفحة الرئيسية.', 'Notification only; does not change the home screen.')}</p>
      <label>{t('العنوان بالعربية', 'Arabic title')}<input
        dir="rtl"
        required
        maxLength={isOffer ? 100 : 120}
        value={draft.titleAr}
        onChange={e => setDraft({ ...draft, titleAr: e.target.value })}
      /></label>
      <label>{t('العنوان بالإنجليزية', 'English title')}<input
        dir="ltr"
        required
        maxLength={isOffer ? 100 : 120}
        value={draft.titleEn}
        onChange={e => setDraft({ ...draft, titleEn: e.target.value })}
      /></label>
      <label>{t('الرسالة بالعربية', 'Arabic message')}<textarea
        dir="rtl"
        required
        maxLength={isOffer ? 250 : isAlert ? 300 : 500}
        value={draft.messageAr}
        onChange={e => setDraft({ ...draft, messageAr: e.target.value })}
      /></label>
      <label>{t('الرسالة بالإنجليزية', 'English message')}<textarea
        dir="ltr"
        required
        maxLength={isOffer ? 250 : isAlert ? 300 : 500}
        value={draft.messageEn}
        onChange={e => setDraft({ ...draft, messageEn: e.target.value })}
      /></label>
    </fieldset>
    {notice && <p className="success-note" role="status">{notice}</p>}{error && <p className="alert" role="alert">{error}</p>}
    {blocked && <p className="muted">{t('احفظ تعديلات الصفحة الرئيسية أولاً قبل نشر عرض أو تنبيه.', 'Save pending home content changes before publishing an offer or alert.')}</p>}
    <button className="primary" disabled={busy || blocked}>{busy ? t('جارٍ الإرسال', 'Sending') : t('إرسال الإشعار', 'Send notification')}</button>
  </form>;
}
