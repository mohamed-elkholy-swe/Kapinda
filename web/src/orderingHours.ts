export const orderingNoticeAr = 'التطبيق لا يقبل الطلبات يومياً من ٤:٠٠ صباحاً إلى ٤:٠٠ مساءً بتوقيت القاهرة.';
export const orderingNoticeEn = 'The application does not accept orders daily from 4:00 AM to 4:00 PM Cairo time.';

export function localizeOrderingMessage(message: string, t: (ar: string, en: string) => string) {
  if (message.startsWith('A pickup location is missing for ')) {
    const [en, ar] = message.split(' / ');
    if (ar) return t(ar, en);
  }
  const pairs = [
    ['أدخل العنوان بالتفصيل.', 'Enter your detailed address.'],
    ['العنوان يجب ألا يزيد عن ٢٥٥ حرفًا.', 'Enter an address of at most 255 characters.'],
    ['أدخل رقم الهاتف.', 'Enter your phone number.'],
    ['أدخل رقم هاتف صحيح.', 'Enter a valid phone number.'],
    ['حدد موقع التوصيل على الخريطة.', 'Choose your delivery location on the map.'],
    ['اختر نقطة توصيل صحيحة.', 'Choose a valid delivery pin.'],
    ['لسه ما بنوصلش للموقع ده. اختار موقع توصيل تاني.', "We don't deliver to this location yet. Choose a different delivery location."],
    [orderingNoticeAr, orderingNoticeEn],
    ['لم يتم إعداد حساب رسوم التوصيل بعد.', 'Delivery pricing has not been set up yet.'],
    ['اختر موقع توصيل صالح.', 'Choose a valid delivery pin.'],
    ['موقع أحد المطاعم في السلة غير محدد على الخريطة.', 'A restaurant in your basket is missing its map location.'],
    ['لم يتم العثور على طريق للتوصيل. اختر موقعًا آخر.', 'No delivery route was found. Choose a different pin.'],
    ['تعذر حساب رسوم التوصيل حاليًا. حاول مرة أخرى.', 'Delivery pricing is temporarily unavailable. Try again.'],
    ['تغيرت رسوم التوصيل. راجع الرسوم الجديدة وحاول مرة أخرى.', 'The delivery fee has changed. Review the new fee and try again.'],
    ['اسم العميل مطلوب', 'Customer name is required'],
    ['الاسم يجب ألا يتجاوز ١٠٠ حرف', 'Name must not exceed 100 characters'],
  ];
  for (const [ar, en] of pairs) {
    if (message === ar || message === en || message === `${ar} / ${en}` || message === `${en} / ${ar}`) return t(ar, en);
  }
  return message;
}

export function orderingIsOpen(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hourCycle: 'h23' }).format(now));
  return hour < 4 || hour >= 16;
}
