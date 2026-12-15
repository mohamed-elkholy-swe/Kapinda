import HomeOffers from './HomeOffers';
import EditorButton from './EditorButton';
import EditorForm from './EditorForm';
import MenuItemFields, { readMenuItemFields } from './MenuItemFields';
import ProductFormDialog from './ProductFormDialog';
import RestaurantDetailsFields, { readRestaurantDetails } from './RestaurantDetailsFields';
import useRestaurantCategories from './useRestaurantCategories';
import ManagedRestaurantList from './ManagedRestaurantList';
import ActivationControl from './ActivationControl';
import BulkMenuEditor from './BulkMenuEditor';
import DishCard from './DishCard';
import { ManagedMenuCategories } from './MenuCategory';
import useAutoRefresh from './useAutoRefresh';
import useHistoryState from './useHistoryState';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Restaurant, MenuItem } from './types';
import type { Translate } from './Orders';
import { foodEmoji } from './visuals';
export default function RestaurantWorkspace({ t, money, onChanged, supervisor = false }: { t: Translate; money: (n: number) => string; onChanged: () => void; supervisor?: boolean }) {
  const { categories: restaurantCategories, reload: reloadCategories } = useRestaurantCategories();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]), [selected, setSelected] = useHistoryState<string>('managedRestaurant', '');
  const [item, setItem] = useState<MenuItem | null>(null), [tab, setTab] = useHistoryState<string>('restaurantTab', 'info');
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [loaded, setLoaded] = useState(false);
  async function load() {
    await reloadCategories();
    setRestaurants(await api<Restaurant[]>('/restaurant-workspace/restaurants', {}, true));
    setLoaded(true);
    if (!loaded) setError('');
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed'); } finally { setBusy(false); }
  }
  useEffect(() => {
    setRestaurants([]);
    void run(load);
  }, [supervisor]);
  useAutoRefresh(load, !busy);
  useEffect(() => {
    setProductFormOpen(false);
    setItem(null);
  }, [selected, tab]);
  const restaurant = restaurants.find(r => r.id === selected);
  async function saveInfo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const details = readRestaurantDetails(e.currentTarget);
    if (!restaurant) return;
    await run(async () => {
      await api(`/restaurant-workspace/restaurants/${restaurant.id}`, { method: 'PUT', body: JSON.stringify(details) }, true);
      await load();
      onChanged();
      setNotice(t('تم تحديث بيانات المطعم', 'Restaurant details updated'));
    });
  }
  async function saveDish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!restaurant) return;
    const details = readMenuItemFields(e.currentTarget);
    await run(async () => {
      await api(`/restaurant-workspace/restaurants/${restaurant.id}/menu${item ? `/${item.id}` : ''}`, { method: item ? 'PUT' : 'POST', body: JSON.stringify(details) }, true);
      setItem(null);
      setProductFormOpen(false);
      await load();
      onChanged();
      setNotice(t('تم حفظ الصنف', 'Dish saved'));
    });
  }
  return <section className="page"><div className="section-heading"><div><span className="eyebrow">{t('مطبخك، بطريقتك', 'YOUR KITCHEN. YOUR WAY.')}</span><h1>{supervisor ? t('إدارة كل المطاعم', 'All restaurant operations') : t('إدارة مطاعمي', 'My restaurants')}</h1><p className="muted">{supervisor ? t('يمكنك إدارة بيانات ومنيو كل مطاعم المنصة.', 'Manage the details and menus of every restaurant on the platform.') : t('عدل بيانات ومنيو المطاعم المخصصة لحسابك.', 'Keep your assigned restaurants and menus up to date.')}</p></div></div>{error && <p className="alert" role="alert">{error}</p>}{notice && <p className="success-note" role="status">✓ {notice}</p>}
    {!restaurant ? <ManagedRestaurantList
      restaurants={restaurants} categories={restaurantCategories} t={t} money={money}
      endpoint="/restaurant-workspace/restaurants" loaded={loaded} busy={busy}
      onChanged={async () => { await load(); onChanged(); }}
      renderActions={r => <button type="button" className="primary" onClick={() => {
        setSelected(r.id);
        setTab('info');
        setItem(null);
      }}>{t('إدارة المطعم', 'Manage restaurant')}</button>}
    /> : <div className={`restaurant-workspace-editor${tab === 'info' ? ' restaurant-workspace-details' : ''}`}><div className="restaurant-workspace-toolbar"><button className="back-link" onClick={() => setSelected('')}>↗ {t('كل مطاعمي', 'All my restaurants')}</button><ActivationControl
      iconOnly
      active={restaurant.active}
      name={restaurant.name}
      endpoint={`/restaurant-workspace/restaurants/${restaurant.id}`}
      t={t}
      disabled={busy}
      onChanged={async () => {
        await load();
        onChanged();
      }}
    /></div><div className="categories restaurant-workspace-tabs"><button className={tab === 'info' ? 'chosen' : ''} onClick={() => setTab('info')}>{t('بيانات المطعم', 'Restaurant details')}</button><button className={tab === 'menu' ? 'chosen' : ''} onClick={() => setTab('menu')}>{t('إدارة المنيو', 'Manage menu')}</button><button className={tab === 'offers' ? 'chosen' : ''} onClick={() => setTab('offers')}>{t('العروض', 'Offers')}</button></div>{tab === 'offers' ? <HomeOffers key={restaurant.id} t={t} restaurants={[restaurant]} restaurantId={restaurant.id}
        onMenuOfferChange={(storeId, item) => setRestaurants(current => current.map(store => store.id === storeId
          ? { ...store, menu: store.menu.map(row => row.id === item.id ? item : row) } : store))} /> : tab === 'info' ? <EditorForm t={t} error={error} className="panel form centered-restaurant-form" key={restaurant.id} onSubmit={saveInfo}>
      <RestaurantDetailsFields t={t} restaurant={restaurant} allowCreateCategory={supervisor} />
      <div className="form-actions"><EditorButton icon="save" type="submit" className="primary" disabled={busy} label={t('حفظ التعديلات', 'Save changes')} /></div>
    </EditorForm> : <div><BulkMenuEditor
      restaurant={restaurant}
      key={restaurant.id}
      t={t}
      endpoint={`/restaurant-workspace/restaurants/${restaurant.id}`}
      onChanged={async () => {
        await load();
        onChanged();
      }}
    /><div className="menu-management-layout"><div className="panel"><div className="section-heading">
      <h2>{t('قائمة الطعام', 'The menu')}</h2>
      <EditorButton icon="plus" label={t('إضافة صنف', 'Add item')} className="primary" disabled={busy} onClick={() => { setItem(null); setError(''); setProductFormOpen(true); }} />
    </div><ManagedMenuCategories
      restaurant={restaurant}
      t={t}
      endpoint={`/restaurant-workspace/restaurants/${restaurant.id}`}
      onDeleted={async () => {
        await load();
        onChanged();
      }}
      renderItem={(dish, index) => <DishCard
        key={dish.id}
        item={dish}
        index={index}
        fallback={foodEmoji(restaurant.category)}
        price={money(dish.price)}
      ><div className="button-row menu-item-actions"><ActivationControl iconOnly
        active={dish.active}
        name={dish.name}
        endpoint={`/restaurant-workspace/restaurants/${restaurant.id}/menu/${dish.id}`}
        t={t}
        disabled={busy}
        onChanged={async () => {
          await load();
          onChanged();
        }}
      /><EditorButton icon="edit" label={t('تعديل الصنف', 'Edit item')} disabled={busy} onClick={() => { setItem(dish); setError(''); setProductFormOpen(true); }} /><EditorButton icon="trash" label={t('حذف الصنف', 'Delete item')}
        className="danger"
        disabled={busy}
        onClick={() => {
          if (window.confirm(t('حذف الصنف؟', 'Delete this dish?'))) void run(async () => {
            await api(`/restaurant-workspace/restaurants/${restaurant.id}/menu/${dish.id}`, { method: 'DELETE' }, true);
            if (item?.id === dish.id) setItem(null);
            await load();
            onChanged();
            setNotice(t('تم حذف الصنف', 'Dish deleted'));
          });
        }} /></div></DishCard>}
    />{!restaurant.menu.length && <p className="empty">{t('ضيف أول صنف.', 'Add your first dish.')}</p>}</div><>{productFormOpen && <ProductFormDialog t={t} busy={busy} onClose={() => setProductFormOpen(false)}><EditorForm t={t} error={error} key={item?.id || 'new'} onSubmit={saveDish}>
          <h2>{item ? t('تعديل الصنف', 'Edit item') : t('إضافة صنف', 'Add item')}</h2>
          <MenuItemFields item={item} restaurant={restaurant} t={t} endpoint={"/restaurant-workspace/restaurants/" + restaurant.id}
            onChanged={async () => { await load(); onChanged(); }} />
          <div className="form-actions">
            <EditorButton icon="close" label={t('إلغاء', 'Cancel')} disabled={busy} onClick={() => setProductFormOpen(false)} />
            <EditorButton icon="save" label={t('حفظ الصنف', 'Save item')} type="submit" className="primary" disabled={busy} />
          </div>
        </EditorForm></ProductFormDialog>}</></div></div>}</div>}
    {loaded && !restaurants.length && <div className="empty illustrated-empty"><span>⌂</span><h2>{t('لم يتم تخصيص مطاعم لحسابك بعد', 'No restaurants assigned yet')}</h2><p>{t('اطلب من المدير تخصيص مطعم واحد أو أكثر لحسابك.', 'Ask an administrator to assign one or more restaurants to your account.')}</p></div>}
  </section>;
}
