import SettingsCardHeading from './SettingsCardHeading';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import Icon from './Icon';
import type { Translate } from './Orders';
import './admin-settings.css';

export type Offer = {
  titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string;
  restaurantId?: string | null; id?: string | null; hidden?: boolean; itemIds?: string[]; discountPercent?: number | null;
  startDate?: string | null; endDate?: string | null; maxOrders?: number | null;
};
export type HomeSettings = { announcementAr: string; announcementEn: string; offers: Offer[]; announcementVisible?: boolean | null; restaurantsComingSoon?: boolean; groceriesComingSoon: boolean; pharmacyComingSoon: boolean; ordersEnabled?: boolean | null };
export const defaultHomeSettings: HomeSettings = { announcementAr: '', announcementEn: '', offers: [], groceriesComingSoon: true, pharmacyComingSoon: true };

export default function HomeSettingsEditor({ t }: { t: Translate }) {
  const [data, setData] = useState<HomeSettings>();
  const [published, setPublished] = useState<HomeSettings>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function receive(settings: HomeSettings) {
    const next = { ...settings, ordersEnabled: settings.ordersEnabled !== false, announcementVisible: settings.announcementVisible ??
      Boolean(settings.announcementAr.trim() && settings.announcementEn.trim()) };
    setData(next);
    setPublished(next);
  }

  async function load() {
    setBusy(true);
    setError('');
    try {
      receive(await api<HomeSettings>('/home-settings'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر تحميل الإعدادات', 'Could not load settings'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!data || !published || busy) return;
    const { announcementAr, announcementEn, announcementVisible, restaurantsComingSoon,
      groceriesComingSoon, pharmacyComingSoon, ordersEnabled } = data;
    const changed = announcementAr.trim() !== published.announcementAr.trim() ||
      announcementEn.trim() !== published.announcementEn.trim();
    if (announcementVisible && (changed || !published.announcementVisible) && !window.confirm(t('نشر التنبيه وإرسال إشعار للعملاء؟',
      'Publish this alert and notify customers?'))) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      receive(await api<HomeSettings>('/admin/home-display', { method: 'PUT', body: JSON.stringify({
        announcementAr, announcementEn, announcementVisible, restaurantsComingSoon,
        groceriesComingSoon, pharmacyComingSoon, ordersEnabled,
      }) }, true));
      setNotice(t('تم حفظ إعدادات الصفحة الرئيسية', 'Home settings saved'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر حفظ الإعدادات', 'Could not save settings'));
    } finally {
      setBusy(false);
    }
  }

  const categories = [
    { key: 'restaurantsComingSoon', name: t('كل المطاعم', 'All restaurants'), icon: 'food' },
    { key: 'pharmacyComingSoon', name: t('الصيدليات', 'Pharmacy'), icon: 'pharmacy' },
    { key: 'groceriesComingSoon', name: t('البقالة', 'Groceries'), icon: 'groceries' },
  ] as const;

  return <form className="settings-home-form" onSubmit={save}>
    {error && <p className="alert" role="alert">{error}</p>}
    {notice && <p className="success-note" role="status">{notice}</p>}
    {!data ? <button type="button" disabled={busy} onClick={() => void load()}>{busy ? t('جارٍ التحميل', 'Loading') : t('إعادة المحاولة', 'Retry')}</button> :
      <fieldset className="admin-settings-grid settings-controls" disabled={busy}>
        <section className="panel form settings-card">
          <SettingsCardHeading icon="bell" title={t('تنبيه الصفحة الرئيسية', 'Home alert')} />
          <label className="settings-switch">
            <span>{t('إظهار التنبيه للعملاء', 'Show alert to customers')}</span>
            <input type="checkbox" role="switch" checked={Boolean(data.announcementVisible)}
              onChange={e => setData({ ...data, announcementVisible: e.target.checked })} />
          </label>
          <p className="muted">{t('إظهار تنبيه مخفي أو تعديل تنبيه ظاهر يرسل إشعارًا للعملاء.',
            'Showing a hidden alert or editing a visible alert also notifies customers.')}</p>
          <div className="settings-language-grid"><label>{t('التنبيه بالعربية', 'Arabic alert')}<textarea dir="rtl" maxLength={300} required={Boolean(data.announcementVisible)}
            value={data.announcementAr} onChange={e => setData({ ...data, announcementAr: e.target.value })} /></label>
          <label>{t('التنبيه بالإنجليزية', 'English alert')}<textarea dir="ltr" maxLength={300} required={Boolean(data.announcementVisible)}
            value={data.announcementEn} onChange={e => setData({ ...data, announcementEn: e.target.value })} /></label></div>
          {data.announcementVisible && t(data.announcementAr, data.announcementEn).trim() && <div className="settings-alert-preview">
            <span>{t('معاينة التنبيه', 'Alert preview')}</span>
            <p><Icon name="megaphone" size={17} />{t(data.announcementAr, data.announcementEn)}</p>
          </div>}
        </section>
        <section className="panel form settings-card">
          <SettingsCardHeading icon="grid" title={t('الأقسام الرئيسية', 'Main categories')} />
          {categories.map(({ key, name, icon }) => <label className="settings-switch" key={key}>
            <span><span className="settings-category-icon"><Icon name={icon} size={18} /></span><span>{name}<small>{data[key] ? t('قريبًا', 'Coming soon') : t('متاح', 'Available')}</small></span></span>
            <input type="checkbox" role="switch" aria-label={name} checked={!data[key]}
              onChange={e => setData({ ...data, [key]: !e.target.checked })} />
          </label>)}
        </section>
        <section className="panel form settings-card">
          <SettingsCardHeading icon="orders" title={t('استقبال الطلبات', 'Ordering')} />
          <label className="settings-switch">
            <span>{t('قبول طلبات جديدة', 'Accept new orders')}</span>
            <input type="checkbox" role="switch" checked={data.ordersEnabled !== false}
              onChange={e => setData({ ...data, ordersEnabled: e.target.checked })} />
          </label>
          <p className="muted">{t('عند إيقاف الطلبات وحفظ الإعدادات، سيظهر للعملاء تنبيه يطلب منهم الاتصال بالدعم.',
            'When you turn off ordering and save, customers will see a notice asking them to call support.')}</p>
        </section>
        <div className="settings-save"><button className="primary" disabled={JSON.stringify(data) === JSON.stringify(published)}>{t('حفظ إعدادات الصفحة الرئيسية', 'Save home settings')}</button></div>
      </fieldset>}
  </form>;
}
