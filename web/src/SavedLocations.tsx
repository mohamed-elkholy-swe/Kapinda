import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import DeliveryLocationPicker, { readDeliveryLocation, type DeliveryLocation } from './DeliveryLocationPicker';
import Icon from './Icon';
import { clickedDialogBackdrop } from './dialogBackdrop';
import type { Translate } from './Orders';

export type LocationChoice = DeliveryLocation & { address?: string; id?: string };
type SavedLocation = LocationChoice & { id: string; address: string; isDefault: boolean };
const endpoint = '/account/me/locations';

export function useSavedLocations(uid?: string) {
  const [result, setResult] = useState<{ uid: string; locations: SavedLocation[]; error?: boolean }>();
  const [revision, setRevision] = useState(0);
  const current = result?.uid === uid ? result : undefined;
  useEffect(() => {
    setResult(previous => previous?.uid === uid ? previous : undefined);
    if (!uid) return;
    let active = true;
    api<SavedLocation[]>(endpoint, {}, true).then(
      locations => { if (active) setResult({ uid, locations }); },
      () => { if (active) setResult({ uid, locations: [], error: true }); },
    );
    return () => { active = false; };
  }, [uid, revision]);

  async function save(location: LocationChoice) {
    if (!uid) throw new Error('Sign in to save a location.');
    const body = JSON.stringify(location);
    if (location.id) {
      const locations = await api<SavedLocation[]>(endpoint + '/' + location.id, { method: 'PUT', body }, true);
      setResult({ uid, locations });
      return locations.find(item => item.id === location.id)!;
    }
    const added = await api<SavedLocation>(endpoint, { method: 'POST', body }, true);
    setResult(previous => ({
      uid,
      locations: [...(previous?.uid === uid ? previous.locations : []), added],
    }));
    return added;
  }

  async function change(id: string, operation: 'delete' | 'default') {
    if (!uid) return;
    const path = endpoint + '/' + id + (operation === 'default' ? '/default' : '');
    const locations = await api<SavedLocation[]>(path, { method: operation === 'delete' ? 'DELETE' : 'PUT' }, true);
    setResult({ uid, locations });
  }

  return {
    locations: current?.locations ?? [],
    loading: !!uid && !current,
    error: current?.error,
    retry: () => {
      setResult(undefined);
      setRevision(value => value + 1);
    },
    save,
    change,
  };
}

type Props = {
  t: Translate;
  accountLocations: ReturnType<typeof useSavedLocations>;
  canSave: boolean;
  selected: LocationChoice | null;
  manage: boolean;
  onChoose: (location: LocationChoice) => void;
  onClose: () => void;
};

export default function SavedLocations({ t, accountLocations, canSave, selected, manage, onChoose, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<LocationChoice | null>(null);
  const [map, setMap] = useState<{ current: boolean; value: LocationChoice | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [legacy, setLegacy] = useState(readDeliveryLocation);
  const canWrite = canSave && !accountLocations.loading && !accountLocations.error;
  const originalLocation = legacy && !accountLocations.locations.some(location =>
    location.lat === legacy.lat && location.lng === legacy.lng);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, [map]);

  function choose(location: LocationChoice) {
    onChoose(location);
    onClose();
  }

  function edit(location: LocationChoice) {
    setError('');
    setDraft(location);
  }

  async function change(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch {
      setError(t('تعذر تحديث المواقع المحفوظة. حاول مرة أخرى.', 'Could not update saved locations. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {!map && <dialog
      ref={dialog}
      className="delivery-map-dialog saved-locations-dialog"
      onClick={event => {
        if (clickedDialogBackdrop(event)) onClose();
      }}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby="saved-locations-title"
    >
      <div className="form">
        <div className="section-heading saved-location-heading">
          <span className="saved-location-heading-pin"><Icon name="pin" size={26} /></span><h2 id="saved-locations-title">{manage ? t('الأماكن المحفوظة', 'Saved locations') : t('موقع التوصيل', 'Delivery location')}</h2>
          <button type="button" className="saved-location-close" onClick={onClose} aria-label={t('إغلاق', 'Close')}>×</button>
        </div>
        {draft ? <form
          className="form"
          onSubmit={event => {
            event.preventDefault();
            void change(async () => {
              const saved = await accountLocations.save(draft);
              if (legacy && saved.lat === legacy.lat && saved.lng === legacy.lng) setLegacy(null);
              if (manage) setDraft(null);
              else choose(saved);
            });
          }}
        >
          <button type="button" disabled={busy} onClick={() => setMap({ current: false, value: draft })}>
            <Icon name="pin" size={18} />{t('تعديل الموقع على الخريطة', 'Adjust map pin')}
          </button>
          {canSave && <label>{t('اسم المكان', 'Place name')}
            <input
              value={draft.label}
              required={manage}
              maxLength={80}
              disabled={busy}
              placeholder={t('البيت أو الشغل', 'Home or Work')}
              onChange={event => setDraft({ ...draft, label: event.target.value })}
            />
          </label>}
          <label>{t('العنوان بالتفصيل (اختياري)', 'Full address (optional)')}
            <textarea
              value={draft.address ?? ''}
              maxLength={255}
              disabled={busy}
              onChange={event => setDraft({ ...draft, address: event.target.value })}
            />
          </label>
          <div className="saved-location-actions">
            {canSave && <button className="primary" type="submit" disabled={busy || !canWrite || !draft.label.trim()}>{t('حفظ المكان', 'Save location')}</button>}
            {!manage && <button
              type="button"
              disabled={busy}
              className={canSave ? undefined : 'primary'}
              onClick={() => choose({
                label: draft.label.trim() || t('موقع محدد على الخريطة', 'Map location'),
                lat: draft.lat, lng: draft.lng, address: draft.address?.trim(),
              })}
            >{t('استخدم الموقع بدون حفظ', 'Use without saving')}</button>}
            <button type="button" disabled={busy} onClick={() => {
              setDraft(null);
              setError('');
            }}>{t('رجوع', 'Back')}</button>
          </div>
        </form> : <>
          {accountLocations.loading && <p role="status">{t('جاري تحميل المواقع…', 'Loading saved locations…')}</p>}
          {accountLocations.error && <div role="alert">
            <p>{t('تعذر تحميل المواقع المحفوظة.', 'Could not load saved locations.')}</p>
            <button type="button" onClick={accountLocations.retry}>{t('أعد المحاولة', 'Retry')}</button>
          </div>}
          {canSave && !accountLocations.loading && !accountLocations.error && !accountLocations.locations.length && <p>{t('لا توجد أماكن محفوظة.', 'No saved locations yet.')}</p>}
          {accountLocations.locations.length > 0 && <ul className="saved-location-list">
            {accountLocations.locations.map(location => <li key={location.id}>
              {manage ? <>
                <Icon name="pin" size={22} />
                <div className="saved-location-copy">
                  <div><strong><bdi>{location.label}</bdi></strong>
                    {location.isDefault && <small className="saved-location-default">{t('الافتراضي', 'Default')}</small>}
                  </div>
                  {location.address && <small dir="auto">{location.address}</small>}
                </div>
                <button type="button" className="saved-location-icon-button" disabled={busy} onClick={() => edit(location)}
                  aria-label={t('تعديل', 'Edit') + ' ' + location.label}>
                  <Icon name="edit" size={18} />
                </button>
                <details className="saved-location-more">
                  <summary aria-label={t('خيارات', 'Options') + ' ' + location.label}>⋮</summary>
                  <div className="saved-location-menu">
                    {!location.isDefault && <button type="button" disabled={busy}
                      onClick={event => {
                        event.currentTarget.closest('details')?.removeAttribute('open');
                        void change(() => accountLocations.change(location.id, 'default'));
                      }}
                    >{t('تعيين كافتراضي', 'Set as default')}</button>}
                    <button type="button" disabled={busy}
                      onClick={event => {
                        event.currentTarget.closest('details')?.removeAttribute('open');
                        if (window.confirm(t('هل تريد حذف هذا الموقع؟', 'Delete this saved location?'))) {
                          void change(() => accountLocations.change(location.id, 'delete'));
                        }
                      }}
                    >{t('حذف', 'Delete')}</button>
                  </div>
                </details>
              </> : <button
                type="button"
                className="saved-location-option"
                aria-pressed={selected?.id === location.id}
                onClick={() => choose(location)}
              >
                <Icon name="pin" size={22} />
                <span className="saved-location-copy">
                  <strong><bdi>{location.label}</bdi></strong>
                  {location.address && <small dir="auto">{location.address}</small>}
                </span>
                {location.isDefault && <small className="saved-location-default">{t('الافتراضي', 'Default')}</small>}
              </button>}
            </li>)}
          </ul>}
          {canWrite && legacy && originalLocation && <button type="button" disabled={busy} onClick={() => edit(legacy)}>
            {t('إضافة الموقع المحفوظ على هذا الجهاز', 'Add the location saved on this device')}
          </button>}
          <div className="saved-location-actions saved-location-footer">
            <button className="primary" type="button" disabled={busy} onClick={() => setMap({ current: false, value: null })}>
              <span aria-hidden="true">+</span>{t('إضافة موقع جديد', 'Add new location')}
            </button>
            <button type="button" disabled={busy} onClick={() => setMap({ current: true, value: null })}>
              <Icon name="pin" size={18} />{t('استخدم موقعي الحالي', 'Use my current location')}
            </button>
          </div>
        </>}
        {error && <p className="alert" role="alert">{error}</p>}
      </div>
    </dialog>}
    {map && <DeliveryLocationPicker
      t={t}
      checkoutMode
      startWithCurrentLocation={map.current}
      value={map.value}
      onClose={() => setMap(null)}
      onDismiss={onClose}
      onSave={pin => {
        setDraft(previous => previous
          ? { ...previous, lat: pin.lat, lng: pin.lng }
          : { label: '', lat: pin.lat, lng: pin.lng, address: '' });
      }}
    />}
  </>;
}
