import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';

type Code = {
  code: string;
  amount: number;
  mode: 'FIXED' | 'PERCENTAGE';
  usageLimit: number;
  used: number;
  startsOn: string;
  endsOn: string;
};

const endpoint = '/admin/discount-codes';

export default function DiscountCodeAdmin({ t }: { t: Translate }) {
  const [codes, setCodes] = useState<Code[]>([]);
  const [mode, setMode] = useState<Code['mode']>('FIXED');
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
    setBusy(true);
    setSaved('');
    setError('');
    try {
      const code = await api<Code>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          code: String(data.get('code')).trim(), amount: Number(data.get('amount')),
          usageLimit: Number(data.get('usageLimit')), startsOn: data.get('startsOn'),
          endsOn: data.get('endsOn'), mode,
        }),
      }, true);
      setCodes(previous => [...previous.filter(item => item.code !== code.code), code]);
      setSaved(code.code);
      form.reset();
      setMode('FIXED');
    } catch (error) {
      setError(error instanceof Error ? error.message : t('تعذّر إنشاء الكود.', 'Could not create the code.'));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form className="panel form" onSubmit={create}>
      <div className="form-columns">
        <label>{t('نوع خصم التوصيل', 'Delivery discount type')}
          <select value={mode} onChange={event => setMode(event.target.value as Code['mode'])}>
            <option value="FIXED">{t('مبلغ ثابت', 'Fixed amount')}</option>
            <option value="PERCENTAGE">{t('نسبة مئوية', 'Percentage')}</option>
          </select>
        </label>
        <label>{t('الكود', 'Code')}<input name="code" dir="ltr" required maxLength={32} pattern="[A-Za-z0-9_\-]+" /></label>
        <label>{mode === 'PERCENTAGE' ? t('الخصم (%)', 'Discount (%)') : t('الخصم (ج.م)', 'Discount (EGP)')}
          <input name="amount" type="number" min={1} max={mode === 'PERCENTAGE' ? 100 : 2147483647} step={1} required />
        </label>
        <label>{t('الحد الأقصى للاستخدام', 'Total usage limit')}<input name="usageLimit" type="number" min={1} max={2147483647} step={1} required /></label>
        <label>{t('تاريخ البداية', 'Start date')}<input name="startsOn" type="date" required /></label>
        <label>{t('تاريخ النهاية', 'End date')}<input name="endsOn" type="date" required /></label>
      </div>
      <small>{t('التواريخ حسب توقيت القاهرة وتشمل يومي البداية والنهاية. يتوقف الكود عند انتهاء المدة أو بلوغ حد الاستخدام، أيهما أسبق.', 'Dates are inclusive in Cairo time. The code stops when either the end date passes or the usage limit is reached.')}</small>
      <button className="primary" disabled={busy}>{t('إنشاء الكود', 'Create code')}</button>
      {error && <p className="alert" role="alert">{error}</p>}
      {saved && <p className="success-note" role="status">{t('تم إنشاء الكود', 'Code created')} <bdi>{saved}</bdi></p>}
    </form>
    {codes.length > 0 && <div className="panel discount-code-list">
      {codes.map(item => <div key={item.code}>
        <strong><bdi>{item.code}</bdi></strong>
        <span>{item.amount}{item.mode === 'PERCENTAGE' ? '%' : t(' ج.م', ' EGP')}</span>
        <span>{t('الاستخدام', 'Uses')} {item.used}/{item.usageLimit}</span>
        <span><bdi>{item.startsOn}</bdi> – <bdi>{item.endsOn}</bdi></span>
      </div>)}
    </div>}
  </>;
}
