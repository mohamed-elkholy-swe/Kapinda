import { useEffect, useRef, useState, type FormEvent } from 'react';
import Icon, { type IconName } from './Icon';
import RestaurantImage from './RestaurantImage';
import SettingsCardHeading from './SettingsCardHeading';
import { api } from './api';
import { localizedItemName } from './productOptions';
import { cairoOrderDay } from './orderDates';
import type { HomeSettings, Offer } from './HomeSettings';
import type { Translate } from './Orders';
import type { MenuItem, Restaurant } from './types';
import './home-offers-admin.css';

const blankOffer = (restaurantId?: string): Offer => ({
  restaurantId: restaurantId ?? '', titleAr: '', titleEn: '', descriptionAr: '', descriptionEn: '', itemIds: [],
});

type MenuDeal = { store: Restaurant; item: MenuItem };

export default function HomeOffers({ t, restaurants, restaurantId, onMenuOfferChange }: {
  t: Translate; restaurants: Restaurant[]; restaurantId?: string;
  onMenuOfferChange: (storeId: string, item: MenuItem) => void;
}) {
  const endpoint = restaurantId
    ? '/restaurant-workspace/restaurants/' + encodeURIComponent(restaurantId) + '/offers'
    : '/admin/home-offers';
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [draft, setDraft] = useState(() => blankOffer(restaurantId));
  const [editing, setEditing] = useState<number | null>(null);
  const [specific, setSpecific] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [menuEdit, setMenuEdit] = useState<MenuDeal | null>(null);
  const [menuOfferType, setMenuOfferType] = useState<'percent' | 'price'>('percent');
  const form = useRef<HTMLFormElement>(null);

  async function load() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      setOffers(await api<Offer[]>(endpoint, {}, true));
      if (editing !== null) reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر تحميل العروض', 'Could not load offers'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, [endpoint]);

  function reset() {
    setEditing(null);
    setDraft(blankOffer(restaurantId));
    setSpecific(false);
    setQuery('');
    setMenuEdit(null);
  }

  async function save(next: Offer[], message: string, publishId?: string, editingIndex = editing) {
    if (!offers || busy) return false;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const response = await api<HomeSettings>(endpoint, {
        method: 'PUT',
        body: JSON.stringify({ offers: next, previousOffers: offers, publishId }),
      }, true);
      setOffers(response.offers);
      setEditing(editingIndex);
      setStatus(message);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر حفظ العروض', 'Could not save offers'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const store = restaurants.find(row => row.id === draft.restaurantId);
  const storeName = (row: Restaurant) => t(row.details?.nameAr || row.name, row.details?.nameEn || row.name);
  const selected = draft.itemIds ?? [];
  const items = (store?.menu ?? []).filter(item => item.active !== false);
  const matchedItems = items.filter(item => [item.name, item.nameAr, item.nameEn]
    .join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!offers || busy) return;
    const titleAr = draft.titleAr.trim(), titleEn = draft.titleEn.trim();
    if (!titleAr || !titleEn || (specific && !selected.length)) {
      setError(!titleAr || !titleEn ? t('أدخل عنوان العرض باللغتين', 'Enter both offer titles')
        : t('اختر صنفًا واحدًا على الأقل', 'Select at least one item'));
      return;
    }
    const creating = editing === null;
    const offer = {
      ...draft, id: draft.id || crypto.randomUUID(),
      titleAr, titleEn, descriptionAr: draft.descriptionAr.trim(), descriptionEn: draft.descriptionEn.trim(),
      itemIds: specific ? selected : [],
      discountPercent: draft.restaurantId ? draft.discountPercent : null,
      maxOrders: draft.restaurantId ? draft.maxOrders : null,
    };
    const next = creating ? [offer, ...offers] : offers.map((row, index) => index === editing ? offer : row);
    if (await save(next, creating ? t('تم نشر العرض وإرسال الإشعار', 'Offer published and notification queued')
      : t('تم حفظ العرض', 'Offer saved'), creating ? offer.id ?? undefined : undefined)) reset();
  }

  function edit(index: number) {
    if (!offers) return;
    const offer = offers[index];
    setMenuEdit(null);
    setDraft(offer);
    setSpecific(Boolean(offer.itemIds?.length));
    setEditing(index);
    setQuery('');
    setError('');
    form.current?.scrollIntoView({ block: 'start' });
    form.current?.querySelector<HTMLSelectElement>('select')?.focus({ preventScroll: true });
  }

  async function updateMenuDeal(deal: MenuDeal, data?: FormData) {
    if (busy) return;
    if (!data && !window.confirm(t('هل تريد حذف خصم هذا الصنف؟', 'Remove this item discount?'))) return;
    const prefix = restaurantId ? '/restaurant-workspace/restaurants/' : '/admin/restaurants/';
    const path = prefix + encodeURIComponent(deal.store.id) + '/menu/' + encodeURIComponent(deal.item.id) + '/offer';
    const change = data ? {
      [menuOfferType === 'percent' ? 'offerPercent' : 'offerPrice']: Number(data.get('amount')),
      offerStart: data.get('start') || null,
      offerEnd: data.get('end') || null,
    } : {};
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const item = await api<MenuItem>(path, { method: 'PUT', body: JSON.stringify(change) }, true);
      onMenuOfferChange(deal.store.id, item);
      if (menuEdit?.item.id === deal.item.id && menuEdit.store.id === deal.store.id) reset();
      setStatus(data ? t('تم حفظ خصم الصنف', 'Item discount saved') : t('تم حذف خصم الصنف', 'Item discount removed'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر تحديث خصم الصنف', 'Could not update item discount'));
    } finally {
      setBusy(false);
    }
  }

  function editMenuDeal(deal: MenuDeal) {
    setMenuEdit(deal);
    setMenuOfferType(deal.item.offerPercent != null ? 'percent' : 'price');
    setEditing(null);
    setError('');
    form.current?.scrollIntoView({ block: 'start' });
  }

  function move(from: number, to: number) {
    if (!offers || from === to || to < 0 || to >= offers.length) return;
    const next = [...offers];
    const [offer] = next.splice(from, 1);
    next.splice(to, 0, offer);
    const index = editing === null ? null : next.indexOf(offers[editing]);
    void save(next, t('تم حفظ ترتيب العروض', 'Offer order saved'), undefined, index);
  }

  function toggle(index: number) {
    if (!offers) return;
    const hidden = !offers[index].hidden;
    void save(offers.map((offer, i) => i === index ? { ...offer, hidden } : offer),
      hidden ? t('تم إخفاء العرض', 'Offer hidden') : t('تم إظهار العرض', 'Offer shown'))
      .then(saved => { if (saved && editing === index) setDraft(current => ({ ...current, hidden })); });
  }

  async function remove(index: number) {
    if (!offers || !window.confirm(t('هل تريد حذف هذا العرض نهائيًا؟', 'Permanently delete this offer?'))) return;
    const next = offers.filter((_, i) => i !== index);
    const nextEditing = editing === null || editing === index ? null : next.indexOf(offers[editing]);
    if (await save(next, t('تم حذف العرض', 'Offer deleted'), undefined, nextEditing) && editing === index) reset();
  }

  function action(icon: IconName, label: string, run: () => void, disabled = false, className = '') {
    return <button type="button" className={className} title={label} aria-label={label}
      disabled={busy || disabled} onClick={run}><Icon name={icon} size={17} /></button>;
  }

  const scope = specific ? t('أصناف محددة', 'Specific items') : t('كل الأصناف', 'All items');
  const today = cairoOrderDay(new Date());
  const menuDeals = restaurants.flatMap(store => store.menu
    .filter(item => item.offerPercent != null || item.offerPrice != null)
    .map(item => ({ store, item })));
  return <div className="offers-workspace">
    {error && <div className="alert offers-feedback" role="alert">{error}
      <button type="button" disabled={busy} onClick={() => void load()}>{t('إعادة التحميل', 'Reload')}</button>
    </div>}
    {status && <p className="success-note" role="status">{status}</p>}
    {!offers ? (busy && <p role="status">{t('جارٍ تحميل العروض…', 'Loading offers…')}</p>) : <div className="offers-workspace-grid">
      {menuEdit ? <form ref={form} className="panel form settings-card offers-compose"
        key={JSON.stringify([menuEdit.store.id, menuEdit.item.id])} onSubmit={event => {
          event.preventDefault();
          void updateMenuDeal(menuEdit, new FormData(event.currentTarget));
        }}>
        <SettingsCardHeading icon="edit" title={t('تعديل خصم الصنف', 'Edit item discount')} />
        <strong>{localizedItemName(menuEdit.item, t('ar', 'en'))}</strong>
        <small className="muted">{storeName(menuEdit.store)}</small>
        <fieldset className="offers-compose-fields" disabled={busy}>
          <label>{t('نوع الخصم', 'Discount type')}
            <select value={menuOfferType} onChange={event => setMenuOfferType(event.target.value as 'percent' | 'price')}>
              <option value="percent">{t('نسبة مئوية', 'Percentage')}</option>
              <option value="price">{t('سعر العرض', 'Offer price')}</option>
            </select>
          </label>
          <label>{menuOfferType === 'percent' ? t('نسبة الخصم (%)', 'Discount (%)') : t('سعر العرض بالجنيه', 'Offer price (EGP)')}
            <input key={menuOfferType} type="number" name="amount" min={1} step={1} required
              max={menuOfferType === 'percent' ? 99 : menuEdit.item.price - 1}
              defaultValue={menuOfferType === 'percent' ? menuEdit.item.offerPercent ?? '' : menuEdit.item.offerPrice ?? ''} />
          </label>
          <div className="offers-limit-grid">
            <label>{t('تاريخ البداية', 'Start date')}
              <input type="date" name="start" required={menuOfferType === 'percent'} defaultValue={menuEdit.item.offerStart ?? ''} />
            </label>
            <label>{t('تاريخ النهاية', 'End date')}
              <input type="date" name="end" required={menuOfferType === 'percent'} defaultValue={menuEdit.item.offerEnd ?? ''} />
            </label>
          </div>
          <div className="offers-compose-actions">
            <button type="submit" className="primary"><Icon name="save" size={18} />{t('حفظ التعديلات', 'Save changes')}</button>
            <button type="button" onClick={reset}>{t('إلغاء', 'Cancel')}</button>
          </div>
        </fieldset>
      </form> : <form ref={form} className="panel form settings-card offers-compose" onSubmit={submit}>
        <SettingsCardHeading icon={editing === null ? 'gift' : 'edit'}
          title={editing === null ? t('إنشاء عرض', 'Create an offer') : t('تعديل العرض', 'Edit offer')} />
        <fieldset disabled={busy} className="offers-compose-fields">
          <label>{t('المتجر', 'Store')}
            <select required={editing === null} disabled={Boolean(restaurantId)} value={draft.restaurantId ?? ''}
              onChange={event => {
                setDraft({ ...draft, restaurantId: event.target.value, itemIds: [] });
                setQuery('');
              }}>
              <option value="">{editing !== null && !draft.restaurantId
                ? t('عرض كابيندا عام', 'Kapinda-wide offer') : t('اختر متجرًا', 'Select a store')}</option>
              {restaurants.map(row => <option key={row.id} value={row.id}>{storeName(row)}</option>)}
            </select>
          </label>
          {draft.restaurantId || editing !== null ? <>
            <fieldset className="offers-scope">
              <legend>{t('الأصناف المشمولة', 'Items covered')}</legend>
              {[false, true].map(value => <label key={String(value)} data-selected={specific === value}>
                <input type="radio" name="offer-scope" checked={specific === value}
                  disabled={value && !store} onChange={() => setSpecific(value)} />
                <Icon name={value ? 'clipboard' : 'grid'} size={20} />
                {value ? t('أصناف محددة', 'Specific items') : t('كل الأصناف', 'All items')}
              </label>)}
            </fieldset>
            {draft.restaurantId && <label>{t('نسبة الخصم (%)', 'Discount percentage (%)')} *
              <input type="number" min={1} max={99} step={1} required value={draft.discountPercent ?? ''}
                onChange={event => setDraft({ ...draft, discountPercent: event.target.value ? event.target.valueAsNumber : null })} />
              {editing !== null && offers[editing]?.discountPercent == null && <small>
                {t('أدخل النسبة لتفعيل الخصم في السلة.', 'Enter a percentage to apply this offer at checkout.')}
              </small>}
            </label>}
            {specific && <div className="offers-picker">
              <label>{t('ابحث في قائمة المتجر', 'Search the store menu')}
                <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
              </label>
              <small aria-live="polite">{selected.length} {t('مختارة', 'selected')}</small>
              <div className="offers-picker-list">
                {matchedItems.map(item => <label key={item.id}>
                  <input type="checkbox" checked={selected.includes(item.id)} onChange={event => {
                    const itemIds = event.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id);
                    setDraft({ ...draft, itemIds });
                  }} />
                  {localizedItemName(item, t('ar', 'en'))}
                </label>)}
                {!matchedItems.length && <p className="muted">{t('لا توجد أصناف مطابقة', 'No matching items')}</p>}
                {selected.filter(id => !items.some(item => item.id === id)).map(id => <label key={id}>
                  <input type="checkbox" checked onChange={() => setDraft({ ...draft, itemIds: selected.filter(itemId => itemId !== id) })} />
                  {t('صنف غير متاح', 'Unavailable item')}
                </label>)}
              </div>
            </div>}
            <div className="offers-limit-grid">
              <label>{t('تاريخ البداية', 'Start date')}
                <input type="date" max={draft.endDate || undefined} value={draft.startDate ?? ''}
                  onChange={event => setDraft({ ...draft, startDate: event.target.value || null })} />
              </label>
              <label>{t('تاريخ النهاية', 'End date')}
                <input type="date" min={draft.startDate || undefined} value={draft.endDate ?? ''}
                  onChange={event => setDraft({ ...draft, endDate: event.target.value || null })} />
              </label>
              {draft.restaurantId && <label>{t('الحد الأقصى للطلبات', 'Maximum orders')}
                <input type="number" min={1} max={2147483647} step={1} value={draft.maxOrders ?? ''}
                  placeholder={t('بلا حد', 'Unlimited')}
                  onChange={event => setDraft({ ...draft, maxOrders: event.target.value ? event.target.valueAsNumber : null })} />
              </label>}
            </div>
            <small className="muted">{t('التواريخ بتوقيت القاهرة. يُحتسب كل طلب استفاد من العرض مرة واحدة.',
              'Dates use Cairo time. Each order that uses the offer counts once.')}</small>
            <div className="offers-copy-grid">
              {(['Ar', 'En'] as const).map(language => <div key={language} dir={language === 'Ar' ? 'rtl' : 'ltr'}>
                <label>{language === 'Ar' ? t('العنوان بالعربية', 'Arabic title') : t('العنوان بالإنجليزية', 'English title')} *
                  <input required maxLength={100} value={draft[`title${language}`]}
                    onChange={event => setDraft({ ...draft, [`title${language}`]: event.target.value })} />
                </label>
                <label>{language === 'Ar' ? t('المحتوى بالعربية', 'Arabic content') : t('المحتوى بالإنجليزية', 'English content')}
                  <textarea rows={3} maxLength={250} value={draft[`description${language}`]}
                    onChange={event => setDraft({ ...draft, [`description${language}`]: event.target.value })} />
                </label>
              </div>)}
            </div>
            <div className="offers-preview">
              <div className="offer-preview-icon">
                {store?.details?.photoUrl ? <RestaurantImage src={store.details.photoUrl} name="" /> : <Icon name="gift" size={24} />}
              </div>
              <div>
                <small>{store ? storeName(store) : 'Kapinda'} · {scope}
                  {draft.discountPercent ? ` · ${draft.discountPercent}%` : ''}</small>
                <strong>{t(draft.titleAr, draft.titleEn).trim() || t('معاينة عرض الصفحة الرئيسية', 'Home offer preview')}</strong>
                {t(draft.descriptionAr, draft.descriptionEn).trim() && <p>{t(draft.descriptionAr, draft.descriptionEn)}</p>}
              </div>
            </div>
            <div className="offers-compose-actions">
              <button className="primary" type="submit" disabled={specific && selected.length === 0}>
                <Icon size={18} name={editing === null ? 'bell' : 'save'} />
                {editing === null ? t('نشر وإرسال إشعار', 'Publish & notify') : t('حفظ التعديلات', 'Save changes')}
              </button>
              {editing !== null && <button type="button" onClick={reset}>{t('إلغاء', 'Cancel')}</button>}
            </div>
          </> : null}
        </fieldset>
      </form>}
      <section className="panel form settings-card offers-library">
        <SettingsCardHeading icon="orders" title={restaurantId ? t('عروض المتجر', 'Store offers') : t('عروض كابيندا', 'Kapinda offers')} />
        {offers.length > 1 && <small className="muted">{t('اسحب العروض أو استخدم الأسهم لتغيير ترتيب ظهورها.', 'Drag offers or use the arrows to change their display order.')}</small>}
        {offers.length === 0 && menuDeals.length === 0 && <p className="muted">{t('لا توجد عروض بعد.', 'No offers yet.')}</p>}
        <ol className="offers-catalog">
          {offers.map((offer, index) => {
            const owner = restaurants.find(row => row.id === offer.restaurantId);
            return <li key={offer.id ?? `legacy-${index}`} data-over={dropTarget === index && dragging !== index}
              data-dragging={dragging === index} data-editing={editing === index}
              onDragOver={event => { if (dragging !== null) { event.preventDefault(); setDropTarget(index); } }}
              onDrop={event => {
                event.preventDefault();
                if (dragging !== null) move(dragging, index);
                setDragging(null);
                setDropTarget(null);
              }}>
              <span className="offers-grip" draggable={!busy && offers.length > 1} aria-hidden="true"
                onDragStart={event => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(index));
                  setDragging(index);
                }}
                onDragEnd={() => { setDragging(null); setDropTarget(null); }}><Icon name="grip" size={17} /></span>
              <div className="offers-row-copy">
                <strong><bdi>{t(offer.titleAr, offer.titleEn)}</bdi></strong>
                {offer.discountPercent != null && <small>{t(`خصم ${offer.discountPercent}٪`, `${offer.discountPercent}% off`)}</small>}
                {(offer.startDate || offer.endDate) && <small>
                  {offer.startDate && <><span>{t('من', 'From')} </span><bdi>{offer.startDate}</bdi></>}
                  {offer.startDate && offer.endDate && ' · '}
                  {offer.endDate && <><span>{t('حتى', 'Through')} </span><bdi>{offer.endDate}</bdi></>}
                </small>}
                {offer.maxOrders != null && <small>{t(`الحد الأقصى ${offer.maxOrders} طلب`, `Maximum ${offer.maxOrders} orders`)}</small>}
                <small>{owner ? storeName(owner) : 'Kapinda'} · {offer.itemIds?.length
                  ? t(`${offer.itemIds.length} أصناف`, `${offer.itemIds.length} selected`)
                  : t('كل الأصناف', 'All items')}</small>
                <span className="offers-visibility" data-hidden={Boolean(offer.hidden)}>
                  {offer.hidden ? t('مخفي', 'Hidden')
                    : offer.startDate && today < offer.startDate ? t('مجدول', 'Scheduled')
                    : offer.endDate && today > offer.endDate ? t('منتهي', 'Ended')
                    : t('مفعّل', 'Enabled')}
                </span>
              </div>
              <div className="offers-row-actions">
                {action('chevron', t('تحريك لأعلى', 'Move up'), () => move(index, index - 1), index === 0, 'offers-move-up')}
                {action('chevron', t('تحريك لأسفل', 'Move down'), () => move(index, index + 1), index === offers.length - 1)}
                {action(offer.hidden ? 'eye' : 'eyeOff', offer.hidden ? t('إظهار العرض', 'Show offer') : t('إخفاء العرض', 'Hide offer'), () => toggle(index))}
                {action('edit', t('تعديل العرض', 'Edit offer'), () => edit(index))}
                {action('trash', t('حذف العرض', 'Delete offer'), () => void remove(index), false, 'offer-delete')}
              </div>
            </li>;
          })}
        </ol>
        {menuDeals.length > 0 && <>
          <h3>{t('خصومات أصناف القائمة', 'Menu item discounts')}</h3>
          <ul className="offers-catalog">
            {menuDeals.map(deal => {
              const { store, item } = deal;
              return <li key={JSON.stringify([store.id, item.id])}
                data-editing={menuEdit?.store.id === store.id && menuEdit.item.id === item.id}>
                <span className="offers-grip"><Icon name="gift" size={17} /></span>
                <div className="offers-row-copy">
                  <strong><bdi>{localizedItemName(item, t('ar', 'en'))}</bdi></strong>
                  <small>{storeName(store)} · {item.offerPercent != null
                    ? t(`خصم ${item.offerPercent}٪`, `${item.offerPercent}% off`)
                    : t(`${item.offerPrice} جنيه`, `EGP ${item.offerPrice}`)}</small>
                  {(item.offerStart || item.offerEnd) && <small>
                    {item.offerStart && <>{t('من', 'From')} <bdi>{item.offerStart}</bdi></>}
                    {item.offerStart && item.offerEnd && ' · '}
                    {item.offerEnd && <>{t('حتى', 'Through')} <bdi>{item.offerEnd}</bdi></>}
                  </small>}
                </div>
                <div className="offers-row-actions">
                  {action('edit', t('تعديل خصم الصنف', 'Edit item discount'), () => editMenuDeal(deal))}
                  {action('trash', t('حذف خصم الصنف', 'Remove item discount'), () => void updateMenuDeal(deal), false, 'offer-delete')}
                </div>
              </li>;
            })}
          </ul>
        </>}
      </section>
    </div>}
  </div>;
}
