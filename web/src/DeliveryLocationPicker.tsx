import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import { clickedDialogBackdrop } from './dialogBackdrop';
import { getCurrentLocation, hasAndroidLocationSettings, LocationRequestError, openAndroidLocationSettings, type LocationFailure } from './currentLocation';
import type { Translate } from './Orders';

export type DeliveryLocation = { label: string; lat: number; lng: number };
const initial = { lat: 30.19, lng: 31.13 };
const storageKey = 'kapinda:delivery-location';
export function readDeliveryLocation(): DeliveryLocation | null {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey) || 'null');
    return v && typeof v.label === 'string' && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Math.abs(v.lat) <= 85 && Math.abs(v.lng) <= 180 ? v : null;
  } catch { return null; }
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
function project(lat: number, lng: number, z: number) {
  const size = 256 * 2 ** z, p = clamp(lat, -85, 85) * Math.PI / 180;
  return { x: (lng + 180) / 360 * size, y: (1 - Math.asinh(Math.tan(p)) / Math.PI) / 2 * size };
}
function unproject(x: number, y: number, z: number) {
  const size = 256 * 2 ** z;
  return { lng: ((x / size * 360 + 180) % 360 + 360) % 360 - 180, lat: clamp(Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI, -85, 85) };
}
export default function DeliveryLocationPicker({ t, value, onSave, onClose, onDismiss = onClose, restaurantMode = false, checkoutMode = false, startWithCurrentLocation = false }: { t: Translate; value: DeliveryLocation | null; onSave: (v: DeliveryLocation) => void; onClose: () => void; onDismiss?: () => void; restaurantMode?: boolean; checkoutMode?: boolean; startWithCurrentLocation?: boolean }) {
  const [point, setPoint] = useState(value || initial), [label, setLabel] = useState(value?.label || ''), [zoom, setZoom] = useState(15), [tilesFailed, setTilesFailed] = useState(false), [busy, setBusy] = useState(false);
  const [hasPin, setHasPin] = useState(!!value);
  const [approximatePin, setApproximatePin] = useState(false);
  const [locationFailure, setLocationFailure] = useState<LocationFailure>();
  const [settingsUnavailable, setSettingsUnavailable] = useState(false);
  const canSave = !busy && ((checkoutMode || restaurantMode) ? hasPin : !!label.trim());
  const locationRequest = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null), map = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; origin: typeof point; moved: boolean } | null>(null);
  const dragFrame = useRef(0);
  const [size, setSize] = useState({ width: 320, height: 260 });
  useEffect(() => () => {
    cancelAnimationFrame(dragFrame.current);
    locationRequest.current?.abort();
    locationRequest.current = null;
  }, []);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    const el = map.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const p = project(point.lat, point.lng, zoom);
  const left = p.x - size.width / 2, top = p.y - size.height / 2;
  const firstX = Math.floor(left / 256), lastX = Math.ceil((left + size.width) / 256) - 1;
  const firstY = Math.floor(top / 256), lastY = Math.ceil((top + size.height) / 256) - 1;
  const tiles = useMemo(() => {
    const limit = 2 ** zoom;
    const visible = [];
    for (let y = Math.max(0, firstY); y <= Math.min(lastY, limit - 1); y++) {
      for (let x = firstX; x <= lastX; x++) {
        const wrappedX = ((x % limit) + limit) % limit;
        visible.push(<img key={x + ':' + y + ':' + zoom}
          src={`https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`}
          alt="" draggable={false} onError={() => setTilesFailed(true)}
          style={{ left: (x - firstX) * 256, top: (y - firstY) * 256 }} />);
      }
    }
    return visible;
  }, [firstX, lastX, firstY, lastY, zoom]);
  function selectPoint(next: { lat: number; lng: number }, approximate = false) {
    locationRequest.current?.abort();
    locationRequest.current = null;
    setBusy(false);
    setLocationFailure(undefined);
    setPoint(next);
    setHasPin(true);
    setApproximatePin(approximate);
    if (checkoutMode) setLabel('');
  }
  function move(dx: number, dy: number) { selectPoint(unproject(p.x + dx, p.y + dy, zoom)); }
  async function locate() {
    if (locationRequest.current) return;
    const request = new AbortController();
    locationRequest.current = request;
    setBusy(true);
    setLocationFailure(undefined);
    setSettingsUnavailable(false);
    try {
      const { latitude, longitude, accuracy } = await getCurrentLocation(request.signal);
      if (request.signal.aborted) return;
      locationRequest.current = null;
      selectPoint({ lat: latitude, lng: longitude }, accuracy > 100);
      setZoom(17);
    } catch (error) {
      if (!request.signal.aborted) {
        setLocationFailure(error instanceof LocationRequestError ? error.reason : 'unavailable');
      }
    } finally {
      if (locationRequest.current === request) {
        locationRequest.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (!startWithCurrentLocation) return;
    const frame = requestAnimationFrame(() => void locate());
    return () => cancelAnimationFrame(frame);
  }, [startWithCurrentLocation]);
  const settingsAction = (locationFailure === 'disabled' || locationFailure === 'denied') && hasAndroidLocationSettings()
    ? locationFailure : undefined;
  const locationMessage = locationFailure === 'disabled'
    ? t('خدمة الموقع مقفولة على جهازك. شغّلها وحاول مرة تانية.', 'Location is turned off on this device. Turn it on and try again.')
    : locationFailure === 'denied'
      ? t('اسمح لكابيندا بالوصول للموقع أثناء استخدام التطبيق وحاول مرة تانية.', 'Allow Kapinda to access your location while using the app, then try again.')
      : t('تعذر تحديد موقعك. حاول مرة تانية أو حدد موقعك على الخريطة.', 'Could not get your location. Try again or place the pin on the map.');
  return <dialog ref={dialog} className="delivery-map-dialog" aria-labelledby="delivery-map-title" onClick={event => {
    if (clickedDialogBackdrop(event)) onDismiss();
  }} onCancel={e => {
    e.preventDefault();
    onDismiss();
  }}><form
    className="form"
    onSubmit={e => {
      e.preventDefault();
      e.stopPropagation();
      if (canSave) {
        onSave({ label: label.trim() || (checkoutMode ? point.lat.toFixed(5) + ", " + point.lng.toFixed(5) : ""), lat: point.lat, lng: point.lng });
        onClose();
      }
    }}
  >
      <div className="section-heading"><h2 id="delivery-map-title">{restaurantMode ? t('حدد موقع المطعم', 'Choose restaurant location') : t('حدد موقع التوصيل', 'Choose delivery location')}</h2><button type="button" aria-label={t('إغلاق', 'Close')} onClick={onDismiss}>×</button></div>
      <p>{restaurantMode ? t('حرّك الخريطة أو اضغط عليها لتحديد موقع المطعم.', 'Drag the map or tap to position the restaurant pin.') : t('حرّك الخريطة أو اضغط عليها لتحديد الموقع. يمكنك أيضاً استخدام موقعك الحالي.', 'Drag the map or tap to position the pin. You can also use your current location.')}</p>
      <button type="button" disabled={busy} onClick={() => void locate()}><Icon name="pin" size={18} />{busy ? t('جاري تحديد الموقع…', 'Locating…') : t('استخدم موقعي الحالي', 'Use my current location')}</button>
      {locationFailure && <p role="alert" className="alert">{locationMessage}</p>}
      {settingsAction && !settingsUnavailable && <button type="button" onClick={() => {
        void openAndroidLocationSettings(settingsAction).catch(() => setSettingsUnavailable(true));
      }}>{settingsAction === 'disabled' ? t('افتح إعدادات الموقع', 'Open Location settings') : t('افتح إعدادات التطبيق', 'Open app settings')}</button>}
      {approximatePin && <small role="status">{t('الموقع تقريبي. عدّل الدبوس لو المكان مش دقيق.', 'This location is approximate. Move the pin if needed.')}</small>}
      <div
        className="delivery-map"
        ref={map}
        dir="ltr"
        role="group"
        tabIndex={0}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          const directions: Record<string, [number, number]> = {
            ArrowLeft: [-100, 0], ArrowRight: [100, 0], ArrowUp: [0, -100], ArrowDown: [0, 100],
          };
          const offset = directions[event.key];
          if (!offset) return;
          event.preventDefault();
          move(...offset);
        }}
        aria-label={t('خريطة التوصيل', 'Delivery map')}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || (event.target instanceof Element && event.target.closest('a'))) return;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: point, moved: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
          if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
          gesture.moved = true;
          const origin = project(gesture.origin.lat, gesture.origin.lng, zoom);
          cancelAnimationFrame(dragFrame.current);
          dragFrame.current = requestAnimationFrame(() => setPoint(unproject(origin.x - dx, origin.y - dy, zoom)));
        }}
        onPointerUp={event => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          cancelAnimationFrame(dragFrame.current);
          drag.current = null;
          if (gesture.moved) {
            const origin = project(gesture.origin.lat, gesture.origin.lng, zoom);
            selectPoint(unproject(origin.x + gesture.x - event.clientX, origin.y + gesture.y - event.clientY, zoom));
          } else {
            const r = event.currentTarget.getBoundingClientRect();
            move(event.clientX - r.left - size.width / 2, event.clientY - r.top - size.height / 2);
          }
        }}
        onLostPointerCapture={event => {
          if (drag.current?.id !== event.pointerId) return;
          cancelAnimationFrame(dragFrame.current);
          setPoint(drag.current.origin);
          drag.current = null;
        }}
      >
        <div className="delivery-map-tiles" aria-hidden="true"
          style={{ transform: `translate3d(${firstX * 256 - left}px, ${firstY * 256 - top}px, 0)` }}>
          {tiles}
        </div>
        <span className="delivery-map-pin"><Icon name="pin" size={36} /></span>
        <a
          className="map-attribution"
          onClick={e => e.stopPropagation()}
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >© OpenStreetMap contributors</a>
      </div>{tilesFailed && <small role="status">{t("بعض أجزاء الخريطة غير متاحة. يمكنك استخدام موقعك الحالي أو إعادة المحاولة لاحقاً.", "Some map tiles could not load. Use your current location or try again later.")}</small>}<div className="map-controls" dir="ltr"><button type="button" aria-label={t("تكبير", "Zoom in")} disabled={zoom >= 19} onClick={() => setZoom(z => z + 1)}>+</button><button type="button" aria-label={t("تصغير", "Zoom out")} disabled={zoom <= 11} onClick={() => setZoom(z => z - 1)}>−</button></div>
      <small dir="ltr">{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</small>{!restaurantMode && !checkoutMode && <label>{t('العنوان أو اسم المكان', 'Address or place name')}<input
        value={label}
        required
        maxLength={200}
        onChange={e => setLabel(e.target.value)}
        placeholder={t('الشارع، المنطقة، أقرب علامة', 'Street, area, nearest landmark')}
      /></label>}<button className="primary" disabled={!canSave}>{restaurantMode ? t('تأكيد موقع المطعم', 'Confirm restaurant location') : t('تأكيد موقع التوصيل', 'Confirm delivery location')}</button>
    </form></dialog>;
}
