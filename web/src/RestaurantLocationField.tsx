import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import DeliveryLocationPicker, { type DeliveryLocation } from './DeliveryLocationPicker';
import EditorButton from './EditorButton';
import { isGoogleMapsUrl, restaurantPinFromUrl, restaurantPinUrl } from './restaurantLocation';
import type { RestaurantDetails } from './types';
import type { Translate } from './Orders';

export default function RestaurantLocationField({ details, t }: { details?: RestaurantDetails | null; t: Translate }) {
  const legacy = details?.address || '';
  const [ar, setAr] = useState(details?.addressAr || (/[\u0600-\u06ff]/.test(legacy) ? legacy : ''));
  const [en, setEn] = useState(details?.addressEn || (/[a-z]/i.test(legacy) && !/[\u0600-\u06ff]/.test(legacy) ? legacy : ''));
  const [initialPin] = useState<DeliveryLocation | null>(() => details && Number.isFinite(details.latitude) && Number.isFinite(details.longitude) && (details.latitude !== 0 || details.longitude !== 0) ? { lat: details.latitude, lng: details.longitude, label: '' } : restaurantPinFromUrl(details?.mapsUrl || ''));
  const [latitude, setLatitude] = useState(initialPin?.lat.toString() ?? '');
  const [longitude, setLongitude] = useState(initialPin?.lng.toString() ?? '');
  const [url, setUrl] = useState(details?.mapsUrl || (initialPin ? restaurantPinUrl(initialPin.lat, initialPin.lng) : ''));
  const lat = Number(latitude);
  const lng = Number(longitude);
  const pin = latitude && longitude && Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng, label: '' } : null;
  const urlInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  return <div className="restaurant-location-field">
    <label>{t('عنوان المطعم بالعربية (مطلوب)', 'Restaurant address in Arabic (required)')}<textarea
      name="addressAr"
      dir="rtl"
      lang="ar"
      required
      maxLength={1000}
      value={ar}
      onChange={e => {
        setAr(e.target.value);
        e.target.setCustomValidity('');
      }}
      onBlur={e => e.target.setCustomValidity(/[\u0621-\u064a]/.test(e.target.value) ? '' : t('اكتب العنوان بالعربية', 'Enter the address in Arabic'))}
    /></label>
    <label>{t('عنوان المطعم بالإنجليزية (مطلوب)', 'Restaurant address in English (required)')}<textarea
      name="addressEn"
      dir="ltr"
      lang="en"
      required
      maxLength={1000}
      value={en}
      onChange={e => {
        setEn(e.target.value);
        e.target.setCustomValidity('');
      }}
      onBlur={e => e.target.setCustomValidity(/[a-z]/i.test(e.target.value) ? '' : t('اكتب العنوان بالإنجليزية', 'Enter the address in English'))}
    /></label>
    <label>{t('رابط الموقع على خرائط جوجل', 'Google Maps location URL')}<input
      ref={urlInput}
      type="url"
      name="mapsUrl"
      dir="ltr"
      maxLength={2000}
      placeholder="https://maps.app.goo.gl/..."
      value={url}
      onChange={e => {
        setUrl(e.target.value);
        const linkedPin = restaurantPinFromUrl(e.target.value);
        setLatitude(linkedPin?.lat.toString() ?? '');
        setLongitude(linkedPin?.lng.toString() ?? '');
        e.target.setCustomValidity(!e.target.value.trim() || isGoogleMapsUrl(e.target.value) ? '' : t('أدخل رابط خرائط جوجل صحيحاً', 'Enter a valid Google Maps link'));
      }}
    /></label>
    {url && isGoogleMapsUrl(url) && <a href={url} target="_blank" rel="noopener noreferrer">{t('فتح الرابط للتحقق من الموقع', 'Open link to verify location')} ↗</a>}
    <small role="status">{pin
      ? t('تم تحديد نقطة استلام المطعم.', 'Restaurant pickup pin selected.')
      : t('حدّد نقطة استلام المطعم على الخريطة لحساب رسوم التوصيل. رابط المشاركة المختصر وحده لا يكفي.', 'For delivery pricing, select a pickup pin or enter the latitude and longitude from Google Maps.')}</small>
    <div className="form-columns">
      <label>{t('خط العرض', 'Latitude')}<input
        type="number" name="latitude" step="any" min={-85} max={85} dir="ltr"
        value={latitude} required onChange={e => setLatitude(e.target.value)}
      /></label>
      <label>{t('خط الطول', 'Longitude')}<input
        type="number" name="longitude" step="any" min={-180} max={180} dir="ltr"
        value={longitude} required onChange={e => setLongitude(e.target.value)}
      /></label>
    </div>
    <EditorButton icon="pin" label={t('حدد موقع المطعم على الخريطة', 'Select a pin on the map')} onClick={() => setOpen(true)} />
    {open && createPortal(<DeliveryLocationPicker
      restaurantMode
      t={t}
      value={pin}
      onSave={v => {
        setLatitude(v.lat.toString());
        setLongitude(v.lng.toString());
        setUrl(restaurantPinUrl(v.lat, v.lng));
        urlInput.current?.setCustomValidity('');
      }}
      onClose={() => setOpen(false)}
    />, document.body)}
  </div>;
}
