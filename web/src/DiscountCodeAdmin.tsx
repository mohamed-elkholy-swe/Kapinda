import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';

type Code = {
  code: string;
  amount: number;
  usageLimit: number;
  used: number;
  startsOn: string;
  endsOn: string;
  storeIds: string[];
};

const endpoint = '/admin/discount-codes';

export default function DiscountCodeAdmin({ t, restaurants }: {
  t: Translate;
  restaurants: { id: string; name: string }[];
}) {
  const [codes, setCodes] = useState<Code[]>([]);
  const [selectedStores, setSelectedStores] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    let current = true;
    void api<Code[]>(endpoint, {}, true).then(
      result => { if (current) setCodes(previous => [...result, ...previous.filter(item => !result.some(code => code.code === item.code))]); },
      () => { if (current) setError(t('تعذّر تحميل الأكواد.', 'Could not load discount codes.')); },
    );
    return () => { current = false; };
  }, [t]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const storeIds = selectedStores ? data.getAll('storeIds').map(String) : [];
    if (selectedStores && !storeIds.length) {
      setError(t('اختر مطعماً واحداً على الأقل.', 'Select at least one store.'));
      return;
    }
    setBusy(true);
    setSaved('');
    setError('');
    try {
      const code = await api<Code>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          code: String(data.get('code')).trim(), amount: Number(data.get('amount')),
          usageLimit: Number(data.get('usageLimit')), startsOn: data.get('startsOn'),
          endsOn: data.get('endsOn'), storeIds,
        }),
      }, true);
      setCodes(previous => [...previous.filter(item => item.code !== code.code), code]);
      setSaved(code.code);
      form.reset();
      setSelectedStores(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('تعذّر إنشاء الكود.', 'Could not create the code.'));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form className="panel form" onSubmit={create}>
      <div className="form-columns">
        <label>{t('الكود', 'Code')}<input name="code" dir="ltr" required maxLength={32} pattern="[A-Za-z0-9_\-]+" /></label>
        <label>{t('الخصم بالجنيه', 'Discount (EGP)')}<input name="amount" type="number" min={1} max={2147483647} step={1} required /></label>
        <label>{t('الحد الأقصى للاستخدام', 'Total usage limit')}<input name="usageLimit" type="number" min={1} max={2147483647} step={1} required /></label>
        <label>{t('تاريخ البداية', 'Start date')}<input name="startsOn" type="date" required /></label>
        <label>{t('تاريخ النهاية', 'End date')}<input name="endsOn" type="date" required /></label>
        <label>{t('المطاعم المؤهلة', 'Eligible stores')}<select value={selectedStores ? 'selected' : 'all'} onChange={e => setSelectedStores(e.target.value === 'selected')}>
          <option value="all">{t('جميع المطاعم', 'All stores')}</option>
          <option value="selected">{t('مطاعم محددة', 'Selected stores')}</option>
        </select></label>
      </div>
      {selectedStores && <fieldset className="discount-code-stores">
        <legend>{t('اختر المطاعم', 'Select stores')}</legend>
        {restaurants.map(store => <label key={store.id}><input type="checkbox" name="storeIds" value={store.id} />{store.name}</label>)}
      </fieldset>}
      <small>{t('تاريخا البداية والنهاية شاملان بتوقيت القاهرة.', 'Start and end dates are inclusive in Cairo time.')}</small>
      <button className="primary" disabled={busy}>{t('إنشاء الكود', 'Create code')}</button>
      {error && <p className="alert" role="alert">{error}</p>}
      {saved && <p className="success-note" role="status">{t('تم إنشاء الكود', 'Code created')} <bdi>{saved}</bdi></p>}
    </form>
    {codes.length > 0 && <div className="panel discount-code-list">
      {codes.map(item => <div key={item.code}>
        <strong><bdi>{item.code}</bdi></strong>
        <span>{item.amount} {t('ج.م.', 'EGP')}</span>
        <span>{t('الاستخدام', 'Uses')} {item.used}/{item.usageLimit}</span>
        <span><bdi>{item.startsOn}</bdi> – <bdi>{item.endsOn}</bdi></span>
        <span>{item.storeIds.length
          ? item.storeIds.map(id => restaurants.find(store => store.id === id)?.name ?? id).join(', ')
          : t('جميع المطاعم', 'All stores')}</span>
      </div>)}
    </div>}
  </>;
}
