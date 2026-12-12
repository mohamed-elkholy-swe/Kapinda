import type { Translate } from './Orders';

export function localizedDeliveryTime(value: string, t: Translate) {
  const status = value.trim().toLowerCase();
  if (!status || ['غير مؤكد', 'غير مؤكّد', 'غير محدد', 'غير محدّد', 'غير معروف', 'unconfirmed', 'not confirmed', 'not verified', 'unknown', 'not specified', 'n/a'].includes(status)) return t('غير مؤكد', 'Unconfirmed');
  const normalized = value.trim().replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const match = normalized.match(/^(?:من\s+)?(\d+)\s*(?:[-–—]|to|إلى|الى)\s*(\d+)\s*(?:min(?:ute)?s?\.?|دقائق|دقيقة|دقيقه|د)?$/i) || normalized.match(/^(\d+)\s*(?:min(?:ute)?s?\.?|دقائق|دقيقة|دقيقه|د)?$/i);
  if (!match) return value;
  const n = match[2] ? match[1] + '–' + match[2] : match[1];
  return n + ' ' + t('دقيقة', 'min');
}
export function localizedClock(value: string, t: Translate) {
  const [hour, minute] = value.split(':').map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return value;
  return new Intl.DateTimeFormat(t('ar-EG', 'en-GB'), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}
export function restaurantIsOpen(open: string, close: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const time = parts.find(p => p.type === 'hour')?.value + ':' + parts.find(p => p.type === 'minute')?.value;
  return open === close ? true : open < close ? time >= open && time < close : time >= open || time < close;
}
