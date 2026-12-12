import { asciiDigits, normalizeEgyptianPhone, phoneLoginError } from './phoneLoginUtils';
import { useEffect, useState } from 'react';
import { signInWithCustomToken } from 'firebase/auth';
import { api, auth } from './api';
import type { Translate } from './Orders';

export default function PhoneLogin({ t, disabled }: { t: Translate; disabled: boolean }) {
  const [available, setAvailable] = useState<boolean | null>(null), [phone, setPhone] = useState(''), [code, setCode] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [statusAttempt, setStatusAttempt] = useState(0);
  const [challenge, setChallenge] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [retryAt, setRetryAt] = useState(0), [expiresAt, setExpiresAt] = useState(0), [now, setNow] = useState(Date.now());
  useEffect(() => {
    let alive = true;
    api<{ available: boolean }>('/auth/phone/status').then(r => { if (alive) setAvailable(r.available) }).catch(() => { if (alive) setStatusError(true) });
    return () => { alive = false }
  }, [statusAttempt]);
  useEffect(() => {
    if (!retryAt && !expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer)
  }, [retryAt, expiresAt]);
  async function send() {
    if (disabled || busy || !available) return;
    const normalized = normalizeEgyptianPhone(phone); if (!normalized) {
      setError(t('أدخل رقم هاتف مصري صحيح', 'Enter a valid Egyptian mobile number'));
      return;
    }
    setBusy(true); setError('');
    try {
      const result = await api<{ challengeId: string; retryAfter: number; expiresIn: number }>('/auth/phone/start', { method: 'POST', body: JSON.stringify({ phone: normalized, language: t('ar', 'en') }) });
      setPhone(normalized);
      setChallenge(result.challengeId);
      setExpiresAt(Date.now() + result.expiresIn * 1000);
      setCode('');
      setRetryAt(Date.now() + result.retryAfter * 1000);
      setNow(Date.now());
    }
    catch (e) { setError(phoneLoginError(e, t)) } finally { setBusy(false) }
  }
  async function verify() {
    if (disabled || busy || !available || Date.now() >= expiresAt || !/^\d{6}$/.test(code)) return;
    setBusy(true); setError('');
    try {
      if (!auth) throw new Error('Firebase is not configured');
      const result = await api<{ customToken: string }>('/auth/phone/verify', { method: 'POST', body: JSON.stringify({ phone, code, challengeId: challenge }) });
      await signInWithCustomToken(auth, result.customToken);
    }
    catch (e) { setError(phoneLoginError(e, t)) } finally { setBusy(false) }
  }
  const expired = !!challenge && now >= expiresAt;
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const expiryClock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const waiting = Math.max(0, Math.ceil((retryAt - now) / 1000));
  return <div className="phone-login"><h3>{t('الدخول برقم رقم الموبايل', 'Sign in with mobile number')}</h3>
    {statusError ? <div className="muted" role="status">
      <p>{t('تعذّر التحقق من تسجيل الدخول بالرسائل. يمكنك استخدام Google أو المحاولة مرة أخرى.', 'Could not check SMS sign-in. You can use Google or try again.')}</p>
      <button type="button" onClick={() => { setStatusError(false); setStatusAttempt(attempt => attempt + 1); }}>{t('إعادة المحاولة', 'Retry')}</button>
    </div> : available === null ? <p role="status" className="muted">{t("جاري التحقق من الخدمة", "Checking Phone availability…")}</p> : available === false ? <p className="muted" role="status">{t('تسجيل رقم الموبايل غير متاح حالياً. يمكنك استخدام Google.', 'SMS sign-in is not available yet. You can use Google.')}</p> : <form onSubmit={e => {
      e.preventDefault();
      void (challenge ? verify() : send())
    }}>
      <label>{t('رقم الموبايل المصري', 'Egyptian mobile number')}<input
        type="tel"
        dir="ltr"
        value={phone}
        disabled={!!challenge || busy}
        maxLength={30}
        required
        autoComplete="tel"
        placeholder="01012345678"
        onChange={e => setPhone(e.target.value)}
      /></label>
      {challenge && <><p role="status">{t('تم طلب الكود. قد تستغرق الرسالة بعض الوقت.', 'Code requested. The SMS may take a moment.')}</p>{!expired && <p className="muted">{t('الكود صالح لمدة', 'Code expires in')} <bdi>{expiryClock}</bdi></p>}<label>{t('كود التحقق', 'Verification code')}<input
        value={code}
        onChange={e => setCode(asciiDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        dir="ltr"
      /></label></>}
      <button className="primary full" disabled={disabled || busy || !available || expired}>{busy ? t('جارٍ المتابعة…', 'Please wait…') : challenge ? t('تأكيد الكود والدخول', 'Verify & sign in') : t('إرسال كود برسالة نصية', 'Send code by SMS')}</button>
      {expired && <p role="status" className="muted">{t("انتهت صلاحية الرمز. اطلب رمزاً جديداً.", "The code has expired. Request a new one.")}</p>}{challenge && <div className="button-row"><button type="button" disabled={disabled || busy || !available || waiting > 0} onClick={() => void send()}>{t('إعادة إرسال', 'Resend')}{waiting > 0 ? ` (${waiting})` : ''}</button><button type="button" disabled={busy} onClick={() => {
        setChallenge('');
        setCode('');
        setExpiresAt(0);
        setError('')
      }}>{t('تغيير الرقم', 'Change number')}</button></div>}
    </form>}{error && <p className="alert" role="alert">{error}</p>}
  </div>;
}
