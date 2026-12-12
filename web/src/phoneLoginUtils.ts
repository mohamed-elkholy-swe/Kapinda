import type { Translate } from './Orders';
export function asciiDigits(value: string) {
  return value.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}
export function normalizeEgyptianPhone(value: string) {
  let phone = asciiDigits(value).replace(/[\s()\-]/g, '');
  if (/^01[0125]\d{8}$/.test(phone)) phone = '+2' + phone;
  return /^\+201[0125]\d{8}$/.test(phone) ? phone : null;
}
export function phoneLoginError(error: unknown, t: Translate) {
  const text = error instanceof Error ? error.message : '';
  const [en, ar, ...rest] = text.split(' / ');
  if (en && ar && !rest.length && /[\u0600-\u06ff]/.test(ar)) return t(ar, en);
  return t('تعذر إكمال تسجيل الدخول. حاول مرة أخرى بعد قليل.', 'Could not complete sign-in. Please try again shortly.');
}
