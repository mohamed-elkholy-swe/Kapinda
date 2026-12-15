import { useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './Orders';

export type AppliedDiscount = { code: string; amount: number; mode: 'FIXED' | 'PERCENTAGE' };

export function deliveryDiscountFor(discount: AppliedDiscount | undefined, deliveryFee: number) {
  if (!discount) return 0;
  return discount.mode === 'PERCENTAGE'
    ? Math.round(deliveryFee * discount.amount / 100)
    : Math.min(deliveryFee, discount.amount);
}

export default function CheckoutDiscount({ t, enabled, applied, onApply }: {
  t: Translate;
  enabled: boolean;
  applied?: AppliedDiscount;
  onApply: (value?: AppliedDiscount) => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !enabled || !code.trim()) return;
    setBusy(true);
    setError('');
    try {
      onApply(await api<AppliedDiscount>('/orders/discount-code', {
        method: 'POST',
        body: JSON.stringify({ code: code.trim() }),
      }, true));
    } catch (error) {
      setError(error instanceof Error && error.message.startsWith('This discount code')
        ? t('الكود غير صالح أو غير متاح لكل المطاعم في السلة.', 'This code is invalid or unavailable for your basket.')
        : t('تعذّر التحقق من الكود. حاول مرة أخرى.', 'Could not check the code. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return <form className="checkout-discount" onSubmit={submit}>
    <label htmlFor="checkout-discount-code">{t('كود خصم التوصيل', 'Delivery discount code')}</label>
    <div>
      <input id="checkout-discount-code" dir="ltr" maxLength={32} autoComplete="off" value={applied?.code ?? code}
        disabled={busy || !enabled || !!applied} onChange={event => { setCode(event.target.value); setError(''); }} />
      {applied
        ? <button type="button" onClick={() => { onApply(); setCode(''); }}>{t('إزالة', 'Remove')}</button>
        : <button type="submit" disabled={busy || !enabled || !code.trim()}>{busy ? t('جاري التحقق…', 'Checking…') : t('تطبيق', 'Apply')}</button>}
    </div>
    {applied && <small role="status">{t('تم تطبيق الكود.', 'Code applied.')}</small>}
    {!enabled && <small>{t('سجّل الدخول لاستخدام كود الخصم.', 'Sign in to use a discount code.')}</small>}
    {error && <small role="alert" className="checkout-error">{error}</small>}
  </form>;
}
