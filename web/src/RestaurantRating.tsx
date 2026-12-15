import Icon from './Icon';
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Account, Restaurant } from './types';
import type { Translate } from './Orders';

type RatingResponse = { myRating: number | null; feedback: string | null; canRate: boolean };

export default function RestaurantRating({ restaurant, account, t, onLogin, onRated }: {
  restaurant: Restaurant; account: Account | null; t: Translate;
  onLogin: () => void; onRated: () => Promise<void>;
}) {
  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [savedFeedback, setSavedFeedback] = useState('');
  const [saved, setSaved] = useState(0);
  const [canRate, setCanRate] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(account?.role === 'CUSTOMER');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (account?.role !== 'CUSTOMER') return;
    let cancelled = false;
    setLoading(true); setError(''); setCanRate(null); setNotice('');
    api<RatingResponse>(`/account/restaurant-ratings/${restaurant.id}`, {}, true)
      .then(result => {
        if (!cancelled) {
          setFeedback(result.feedback || '');
          setSavedFeedback(result.feedback || '');
          setStars(result.myRating || 0);
          setSaved(result.myRating || 0);
          setCanRate(result.canRate);
        }
      })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load rating'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [restaurant.id, account?.uid, account?.role, retry]);

  async function save() {
    if (!canRate || loading || !stars || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<RatingResponse>(`/account/restaurant-ratings/${restaurant.id}`, { method: 'PUT', body: JSON.stringify({ stars, feedback }) }, true);
      setSaved(result.myRating ?? 0);
      setSavedFeedback(result.feedback ?? '');
      setFeedback(result.feedback ?? '');
      setNotice(saved ? t('تم تحديث تقييمك.', 'Your rating was updated.') : t('تم حفظ تقييمك، شكراً لك!', 'Your rating is saved. Thank you!'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذر حفظ التقييم', 'Could not save your rating'));
      setBusy(false); return;
    }
    try { await onRated(); }
    catch {
      setError(t('تم حفظ تقييمك. أعد تحميل الصفحة لتحديث المتوسط.', 'Your rating was saved. Reload to refresh the average.'));
    }
    finally { setBusy(false); }
  }
  return <section className="panel restaurant-rating" aria-label={t('تقييم المطعم', 'Restaurant rating')}>
    <div><h2>{t('رأيك يهمنا', 'Restaurant feedback')}</h2><p className="muted">{restaurant.ratingCount ? `${restaurant.rating} / 5 · ${restaurant.ratingCount} ${t('تقييم', 'ratings')}` : t('كن أول من يقيّم المطعم.', 'Be the first to rate this restaurant.')}</p></div>
    {!account && <button type="button" onClick={onLogin}>{t('سجل الدخول للتقييم', 'Sign in to rate')}</button>}
    {account && account.role !== 'CUSTOMER' && <p className="muted">{t('التقييم متاح لحسابات العملاء.', 'Ratings are available to customer accounts.')}</p>}
    {account?.role === 'CUSTOMER' && loading && <p role="status">{t('جارٍ تحميل تقييمك…', 'Loading your rating…')}</p>}
    {account?.role === 'CUSTOMER' && !loading && canRate === false && <p className="muted">
      {t('يمكنك تقييم هذا المتجر بعد تقديم طلب واحد على الأقل منه. الطلبات الملغاة لا تُحتسب.', 'You can rate this store after placing at least one order from it. Canceled orders do not count.')}
    </p>}
    {account?.role === 'CUSTOMER' && !loading && canRate && <>
      <fieldset disabled={busy} className="rating-stars">
        <legend>{saved ? t('تعديل تقييمك', 'Update your rating') : t('اختار من نجمة إلى خمس نجوم', 'Choose one to five stars')}</legend>
        <div dir="ltr">{[1, 2, 3, 4, 5].map(value => <label key={value} className={value <= stars ? 'selected' : ''}>
          <input
            type="radio"
            name={`rating-${restaurant.id}`}
            value={value}
            checked={stars === value}
            onChange={() => {
              setStars(value);
              setNotice('');
            }}
            aria-label={`${value} ${t('من ٥ نجوم', 'out of 5 stars')}`}
          /><Icon name="star" size={27} />
        </label>)}</div>
      </fieldset>
      <p className="muted">{t('سيظهر تقييمك وتعليقك للجميع.', 'Your rating and comment will be visible to everyone.')}</p><label>{t('شاركنا رأيك', 'Share your feedback')}<textarea
        value={feedback}
        maxLength={2000}
        disabled={busy}
        onChange={e => {
          setFeedback(e.target.value);
          setNotice('');
        }}
        placeholder={t('كيف كانت تجربتك؟', 'How was your experience?')}
      /></label>
      <button
        type="button"
        className="primary"
        disabled={busy || !stars || (stars === saved && feedback.trim() === savedFeedback)}
        onClick={() => void save()}
      >{busy ? t('جاري الحفظ…', 'Saving…') : saved ? t('تحديث التقييم', 'Update rating') : t('حفظ التقييم', 'Save rating')}</button>
    </>}
    {notice && <p className="success-note" role="status">{notice}</p>}
    {error && <div role="alert"><p className="alert">{error}</p><button type="button" disabled={busy || loading} onClick={() => setRetry(value => value + 1)}>{t('إعادة المحاولة', 'Retry')}</button></div>}
  </section>;
}
