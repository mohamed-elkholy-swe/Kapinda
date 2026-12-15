import { useId, useRef, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Translate } from './OrderStatus';

export default function OrderCancellation({ orderId, endpoint, disabled, onCancelled, t }: {
  orderId: string;
  endpoint: string;
  disabled: boolean;
  onCancelled: () => void;
  t: Translate;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    try {
      await api(endpoint, { method: 'POST', body: JSON.stringify({ reason: reason.trim() || null }) }, true);
      dialog.current?.close();
      onCancelled();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      const [ar, en] = message.split(' / ');
      setError(en ? t(ar, en) : message || t('تعذر إلغاء الطلب. حاول مرة أخرى.', 'Could not cancel the order. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="danger" disabled={disabled} onClick={() => {
      setReason('');
      setError('');
      dialog.current?.showModal();
    }}>{t('إلغاء الطلب', 'Cancel order')}</button>
    <dialog ref={dialog} className="order-cancellation-dialog" aria-labelledby={title} aria-describedby={description}
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <form onSubmit={confirm}>
        <h3 id={title}>{t('إلغاء الطلب', 'Cancel order')} <bdi>#{orderId}</bdi>{t('؟', '?')}</h3>
        <p id={description} className="muted">{t('سيتم إلغاء الطلب بالكامل. سيظهر السبب للعميل إذا أضفته.',
          'This cancels the entire order. The customer will see any reason you add.')}</p>
        <label>{t('سبب الإلغاء (اختياري)', 'Cancellation reason (optional)')}
          <textarea value={reason} onChange={event => setReason(event.target.value)} disabled={busy}
            dir="auto" rows={3} maxLength={500} placeholder={t('أضف ملاحظة قصيرة', 'Add a short note')} />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="order-cancellation-actions">
          <button type="button" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>{t('الإبقاء على الطلب', 'Keep order')}</button>
          <button type="submit" className="order-cancellation-confirm" disabled={busy || disabled}>
            {busy ? t('جارٍ الإلغاء…', 'Cancelling…') : t('إلغاء الطلب', 'Cancel order')}
          </button>
        </div>
      </form>
    </dialog>
  </>;
}
