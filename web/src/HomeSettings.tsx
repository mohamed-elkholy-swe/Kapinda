import NotificationComposer from './NotificationComposer';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';
import type { Restaurant } from './types';
export type Offer = { titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string; restaurantId?: string | null };
export type HomeSettings = { announcementAr: string; announcementEn: string; offers: Offer[]; groceriesComingSoon: boolean; pharmacyComingSoon: boolean };
export const defaultHomeSettings: HomeSettings = { announcementAr: 'نستقبل الطلبات يومياً من ٤ مساءً حتى ٤ صباحاً بتوقيت القاهرة', announcementEn: 'We accept orders daily from 4 PM to 4 AM Cairo time', offers: [], groceriesComingSoon: true, pharmacyComingSoon: true };
const blankOffer = (): Offer => ({ titleAr: '', titleEn: '', descriptionAr: '', descriptionEn: '', restaurantId: null });
export default function HomeSettingsEditor({ t, restaurants }: { t: Translate; restaurants: Restaurant[] }) {
  const [data, setData] = useState<HomeSettings>(defaultHomeSettings), [loaded, setLoaded] = useState(false), [published, setPublished] = useState<HomeSettings | null>(null), [publishing, setPublishing] = useState(false), [savedAnnouncement, setSavedAnnouncement] = useState({ ar: defaultHomeSettings.announcementAr, en: defaultHomeSettings.announcementEn }), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function load() {
    setBusy(true);
    setError('');
    try {
      const next = await api<HomeSettings>('/home-settings');
      setData(next);
      setPublished(next);
      setSavedAnnouncement({ ar: next.announcementAr, en: next.announcementEn });
      setLoaded(true);
    } catch (e) { setError(e instanceof Error ? e.message : t('تعذر التحميل', 'Could not load settings')); } finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (data.announcementAr.trim() && data.announcementEn.trim() && (data.announcementAr.trim() !== savedAnnouncement.ar.trim() || data.announcementEn.trim() !== savedAnnouncement.en.trim()) && !window.confirm(t('حفظ التنبيه وإرساله لجميع العملاء؟', 'Save and send the announcement to all customers?'))) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const next = await api<HomeSettings>('/admin/home-settings', { method: 'PUT', body: JSON.stringify(data) }, true);
      setData(next);
      setPublished(next);
      setSavedAnnouncement({ ar: next.announcementAr, en: next.announcementEn });
      setNotice(t('تم حفظ الصفحة الرئيسية', 'Home content saved'));
    } catch (e) { setError(e instanceof Error ? e.message : t('تعذر الحفظ', 'Could not save')); } finally { setBusy(false); }
  }
  function changeOffer(i: number, key: keyof Offer, value: string | null) { setData(d => ({ ...d, offers: d.offers.map((o, n) => n === i ? { ...o, [key]: value } : o) })); }
  const dirty = published !== null && JSON.stringify(data) !== JSON.stringify(published);
  function receive(settings: HomeSettings) {
    setData(settings);
    setPublished(settings);
    setSavedAnnouncement({ ar: settings.announcementAr, en: settings.announcementEn });
    setLoaded(true);
  }
  return <><form className="panel form" onSubmit={save}><fieldset className="notification-compose-fields" disabled={publishing}><h2>{t('محتوى الصفحة الرئيسية', 'Home screen content')}</h2>{error && <p className="alert" role="alert">{error}</p>}{notice && <p className="success-note" role="status">{notice}</p>}{!loaded ? <button type="button" disabled={busy} onClick={() => void load()}>{t('إعادة المحاولة', 'Retry')}</button> : <>
    <p className="muted">{t('اترك الإعلان فارغاً باللغتين لإخفائه. الإعلان لا يغير مواعيد الطلب الفعلية.', 'Leave both announcements empty to hide the banner. This does not change actual ordering hours.')}</p>
    <label>{t('الإعلان بالعربية', 'Arabic announcement')}<textarea
      maxLength={300}
      dir="rtl"
      value={data.announcementAr}
      onChange={e => setData({ ...data, announcementAr: e.target.value })}
    /></label>
    <label>{t('الإعلان بالإنجليزية', 'English announcement')}<textarea
      maxLength={300}
      dir="ltr"
      value={data.announcementEn}
      onChange={e => setData({ ...data, announcementEn: e.target.value })}
    /></label>
    <p className="muted">{t('عند تغيير التنبيه وحفظه، سيُرسل تلقائياً إلى جميع العملاء النشطين.', 'Saving a changed announcement automatically sends it to all active customers.')}</p>
    <h3>{t('الأقسام', 'Main categories')}</h3><label className="option-checkbox"><input
      type="checkbox"
      checked={data.groceriesComingSoon}
      onChange={e => setData({ ...data, groceriesComingSoon: e.target.checked })}
    />{t('البقالة قريباً', 'Groceries coming soon')}</label><label className="option-checkbox"><input
      type="checkbox"
      checked={data.pharmacyComingSoon}
      onChange={e => setData({ ...data, pharmacyComingSoon: e.target.checked })}
    />{t('الصيدليات قريباً', 'Pharmacy coming soon')}</label>
    <h3>{t('العروض الخاصة', 'Special offers')}</h3>{data.offers.map((o, i) => <fieldset className="option-editor-group" key={i}><legend>{t('عرض', 'Offer')} {i + 1}</legend><label>{t('المطعم (اختياري)', 'Restaurant (optional)')}<select value={o.restaurantId || ''} onChange={e => changeOffer(i, 'restaurantId', e.target.value || null)}><option value="">{t('عرض عام', 'Generic offer')}</option>{o.restaurantId && !restaurants.some(r => r.id === o.restaurantId) && <option value={o.restaurantId}>{t('المطعم غير متاح', 'Unavailable restaurant')} ({o.restaurantId})</option>}{restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>{t('العنوان بالعربية', 'Arabic title')}<input required maxLength={100} value={o.titleAr} onChange={e => changeOffer(i, 'titleAr', e.target.value)} /></label><label>{t('العنوان بالإنجليزية', 'English title')}<input required maxLength={100} value={o.titleEn} onChange={e => changeOffer(i, 'titleEn', e.target.value)} /></label><label>{t('الوصف بالعربية', 'Arabic description')}<textarea maxLength={250} value={o.descriptionAr} onChange={e => changeOffer(i, 'descriptionAr', e.target.value)} /></label><label>{t('الوصف بالإنجليزية', 'English description')}<textarea maxLength={250} value={o.descriptionEn} onChange={e => changeOffer(i, 'descriptionEn', e.target.value)} /></label><button type="button" className="danger" onClick={() => setData({ ...data, offers: data.offers.filter((_, n) => n !== i) })}>{t('حذف العرض', 'Remove offer')}</button></fieldset>)}
    <button
      type="button"
      disabled={data.offers.length >= 6}
      onClick={() => setData({ ...data, offers: [...data.offers, blankOffer()] })}
    >+ {t('إضافة عرض', 'Add offer')}</button><button className="primary" disabled={busy}>{t('حفظ', 'Save')}</button></>}</fieldset></form><NotificationComposer
      t={t}
      restaurants={restaurants}
      homeBlocked={!loaded || dirty || busy}
      onPublishing={setPublishing}
      onPublished={receive}
    /></>;
}
