import { useState } from 'react';
import Icon from './Icon';
import type { MenuItem } from './types';
import type { Translate } from './Orders';

export default function OfferFields({ item, t }: { item?: MenuItem | null; t: Translate }) {
  const [enabled, setEnabled] = useState(item?.offerPercent != null || item?.offerPrice != null);
  const legacyPercent = item?.offerPrice && item.price > item.offerPrice
    ? Math.min(99, Math.max(1, Math.round(100 * (item.price - item.offerPrice) / item.price))) : '';
  return <fieldset className="option-editor-group editor-section">
    <legend><Icon name="gift" size={18} />{t('عرض خاص', 'Special offer')}</legend>
    <label className="option-checkbox"><input name="offerEnabled" type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />{t('تفعيل العرض', 'Enable offer')}</label>
    {enabled && <>
      <small className="muted">{t('عند بدء العرض، سيظهر في قسم العروض ويصل إشعار للعملاء.', 'When the offer starts, it appears in Offers and customers receive a notification.')}</small>
      <label>{t('نسبة الخصم (%)', 'Discount percentage (%)')}<input name="offerPercent" type="number" step="1" min="1" max="99" required defaultValue={item?.offerPercent ?? legacyPercent} /></label>
      <div className="form-columns">
        <label>{t('تاريخ البداية', 'Start date')}<input name="offerStart" type="date" required defaultValue={item?.offerStart ?? ''} /></label>
        <label>{t('تاريخ الانتهاء', 'End date')}<input name="offerEnd" type="date" required defaultValue={item?.offerEnd ?? ''} /></label>
      </div>
      <small>{t('الخصم يطبق على سعر الصنف بعد اختيار الحجم والإضافات. المواعيد بتوقيت القاهرة.', 'The discount applies to the selected size price plus extras. Dates use Cairo time.')}</small>
    </>}
  </fieldset>;
}
export function readOffer(data: FormData) {
  const offerEnabled = data.has('offerEnabled');
  return {
    offerEnabled,
    offerPercent: offerEnabled ? Number(data.get('offerPercent')) : null,
    offerStart: offerEnabled ? String(data.get('offerStart') || '') || null : null,
    offerEnd: offerEnabled ? String(data.get('offerEnd') || '') || null : null,
  };
}
