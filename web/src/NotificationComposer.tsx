import SettingsCardHeading from './SettingsCardHeading';
import { useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';
import type { HomeSettings } from './HomeSettings';
import type { Restaurant } from './types';

const blank = { titleAr: '', titleEn: '', messageAr: '', messageEn: '', restaurantId: '' };
export default function NotificationComposer({ t, kind = 'GENERAL', restaurants = [], restaurantId, endpoint = '/admin/notifications', onPublished, homeBlocked = false, onPublishing }: { t: Translate; kind?: 'GENERAL' | 'OFFER'; restaurants?: Restaurant[]; restaurantId?: string; endpoint?: string; onPublished?: (settings: HomeSettings) => void; homeBlocked?: boolean; onPublishing?: (busy: boolean) => void }) {
  const [draft, setDraft] = useState(blank), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const isOffer = kind === "OFFER";
  const blocked = homeBlocked && isOffer;
  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy || blocked || !window.confirm(t('إرسال هذا الإشعار إلى جميع العملاء النشطين؟', 'Send this notification to all active customers?'))) return;
    setBusy(true); onPublishing?.(true); setError(''); setNotice('');
    try {
      const result = await api<{ recipients: number; homeSettings: HomeSettings | null }>(endpoint, { method: 'POST', body: JSON.stringify({ ...draft, kind, restaurantId: isOffer ? (restaurantId || draft.restaurantId || null) : null }) }, true);
      setNotice(t('تم إرسال الإشعار إلى صندوق إشعارات', 'Notification added to inboxes of') + ' ' + result.recipients + ' ' + t('عميل', 'customers'));
      if (result.homeSettings) onPublished?.(result.homeSettings);
      setDraft(blank);
    } catch (e) { setError(e instanceof Error ? e.message : t('تعذر إرسال الإشعار', 'Could not send notification')); }
    finally {
      setBusy(false);
      onPublishing?.(false);
    }
  }
  return <form className="panel form settings-card settings-composer" onSubmit={send}>
    <SettingsCardHeading icon={isOffer ? "megaphone" : "bell"} title={isOffer ? t('نشر عرض وإرسال إشعار', 'Publish and notify') : t('إشعار عام', 'General notification')} />
    <p className="muted">{t('يصل الإشعار لجميع العملاء النشطين، ويظهر على الأجهزة التي فعّلت الإشعارات.', 'All active customers receive an inbox notification; enabled devices also receive a push notification.')}</p>
    <fieldset disabled={busy} className="notification-compose-fields">
      {isOffer && !restaurantId && <label>{t('المطعم (اختياري)', 'Restaurant (optional)')}<select value={draft.restaurantId} onChange={e => setDraft({ ...draft, restaurantId: e.target.value })}><option value="">{t('عرض عام', 'Generic offer')}</option>{draft.restaurantId && !restaurants.some(r => r.id === draft.restaurantId) && <option value={draft.restaurantId}>{t('المطعم غير متاح', 'Unavailable restaurant')}</option>}{restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      {isOffer && <p className="muted">{t('سيظهر العرض أيضاً في قسم العروض بالصفحة الرئيسية.', 'Also publishes this offer in Offers & special deals on Home.')}</p>}
      <div className="settings-language-grid"><label>{t('العنوان بالعربية', 'Arabic title')}<input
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
        maxLength={isOffer ? 250 : 500}
        value={draft.messageAr}
        onChange={e => setDraft({ ...draft, messageAr: e.target.value })}
      /></label>
      <label>{t('الرسالة بالإنجليزية', 'English message')}<textarea
        dir="ltr"
        required
        maxLength={isOffer ? 250 : 500}
        value={draft.messageEn}
        onChange={e => setDraft({ ...draft, messageEn: e.target.value })}
      /></label>
      </div>
    </fieldset>
    {notice && <p className="success-note" role="status">{notice}</p>}{error && <p className="alert" role="alert">{error}</p>}
    {blocked && <p className="muted">{t('احفظ تعديلات العروض قبل النشر.', 'Save your offer changes before publishing.')}</p>}
    <button className="primary" disabled={busy || blocked}>{busy ? t('جارٍ الإرسال', 'Sending') : isOffer ? t('نشر وإرسال', 'Publish and notify') : t('إرسال الإشعار', 'Send notification')}</button>
  </form>;
}
