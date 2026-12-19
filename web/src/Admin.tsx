import EditorButton from './EditorButton';
import EditorForm from './EditorForm';
import MenuItemFields, { readMenuItemFields } from './MenuItemFields';
import RestaurantDetailsFields, { readRestaurantDetails } from './RestaurantDetailsFields';
import DiscountCodeAdmin from './DiscountCodeAdmin';
import HomeOffers from './HomeOffers';
import NotificationComposer from './NotificationComposer';
import HomeSettingsEditor from './HomeSettings';
import OrderWorkspace from './OrderWorkspace';
import OrderCancellation from './OrderCancellation';
import useRestaurantCategories from './useRestaurantCategories';
import ManagedRestaurantList from './ManagedRestaurantList';
import ProductFormDialog from './ProductFormDialog';
import ActivationControl from './ActivationControl';
import BulkMenuEditor from './BulkMenuEditor';
import DishCard from './DishCard';
import ServiceFeeSettings from './ServiceFeeSettings';
import AdminOverview from './AdminOverview';
import Icon from './Icon';
import { ManagedMenuCategories } from './MenuCategory';
import SupportSettings from './SupportSettings';
import useAutoRefresh from './useAutoRefresh';
import useHistoryState from './useHistoryState';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import UserAccess from './UserAccess';
import BrandMark from './BrandMark';
import { foodEmoji } from './visuals';
import { statuses, type Order, type Restaurant, type MenuItem, type Role } from './types';
import { activeOrder, statusLabel, type Translate } from './Orders';

type Props = { t: Translate; money: (value: number) => string; onChange: () => void; actorUid?: string; actorRole: Role };
type Section = 'overview' | 'orders' | 'restaurants' | 'restaurant-form' | 'menu' | 'users' | 'settings' | 'offers' | 'discount-codes';
export default function Admin({ t, money, onChange, actorUid, actorRole }: Props) {
  const { categories: restaurantCategories, reload: reloadCategories } = useRestaurantCategories();
  const [requestedSection, setSection] = useHistoryState<Section | 'deliveries' | 'delivery-areas'>('admin', 'overview');
  const section = requestedSection === 'deliveries' ? 'orders' :
    requestedSection === 'delivery-areas' ? 'overview' : requestedSection;
  const [adminUserId, setAdminUserId] = useHistoryState<string>('adminUserId', '');
  const [orders, setOrders] = useState<Order[]>([]), [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false);
  const [, setStaffOrder] = useHistoryState('staffOrder', '');
  const [editingId, setEditingId] = useHistoryState<string>('editRestaurant', '');
  const editing = restaurants.find(r => r.id === editingId) || null;
  const setEditing = (value: Restaurant | null) => setEditingId(value?.id || '');
  const [menuRestaurant, setMenuRestaurant] = useHistoryState<string>('menuRestaurant', '');
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [menuItem, setMenuItem] = useState<MenuItem | null>(null);
  async function refresh() {
    const [nextOrders, nextRestaurants] = await Promise.all([
      api<Order[]>('/admin/orders', {}, true),
      api<Restaurant[]>('/admin/restaurants', {}, true),
      reloadCategories(),
    ]);
    setOrders(nextOrders); setRestaurants(nextRestaurants); setLoaded(true);
    if (!loaded) setError('');
  }
  async function run(task: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await task(); } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذر إتمام العملية', 'Could not complete the action'));
    } finally { setBusy(false); }
  }
  useEffect(() => { void run(refresh); }, []);
  useAutoRefresh(refresh, !busy);
  function go(next: Section) {
    if (next === 'users') setAdminUserId('');
    setStaffOrder('');
    setSection(next);
    setError('');
    setNotice('');
  }
  function addRestaurant() {
    setEditing(null);
    go('restaurant-form');
  }
  async function saveRestaurant(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const details = readRestaurantDetails(e.currentTarget);
    await run(async () => {
      await api(`/admin/restaurants${editing ? `/${editing.id}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(details) }, true);
      await refresh(); onChange(); setEditing(null); go('restaurants'); setNotice(t('تم حفظ المطعم بنجاح', 'Restaurant saved successfully'));
    });
  }
  async function saveMenu(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const details = readMenuItemFields(e.currentTarget);
    await run(async () => {
      await api(`/admin/restaurants/${menuRestaurant}/menu${menuItem ? `/${menuItem.id}` : ''}`, { method: menuItem ? 'PUT' : 'POST', body: JSON.stringify(details) }, true);
      await refresh(); onChange(); setMenuItem(null); setProductFormOpen(false); setNotice(t('تم حفظ الصنف', 'Menu item saved'));
    });
  }
  const active = orders.filter(activeOrder);
  const currentRestaurant = restaurants.find(r => r.id === menuRestaurant);
  const title = section === 'offers' ? t('العروض', 'Offers') : section === 'discount-codes' ? t('أكواد الخصم', 'Discount codes') : section === 'settings' ? t('الإعدادات', 'Settings') : section === 'users' ? t('المستخدمون', 'Users') : section === 'overview' ? t('كل حاجة تحت عينك.', 'Overview') : section === 'orders' ? t('إدارة الطلبات', 'Order management') : section === 'restaurants' ? t('مطاعمنا المحلية', 'Our local favourites') : section === 'menu' ? currentRestaurant?.name || t('إدارة المنيو', 'Menu management') : editing ? t('تعديل المطعم', 'Edit restaurant') : t('مطعم جديد، حكاية جديدة.', 'A new restaurant. A new favourite.');
  function orderTable(list: Order[]) {
    return <OrderWorkspace
      key={section}
      orders={list}
      t={t}
      money={money}
      filters={section === 'orders'}
      action={section === 'orders' && actorRole === 'ADMIN' ? order => <><select
        className="status-select"
        aria-label={t('تغيير حالة الطلب', 'Change order status') + ' ' + order.id}
        value={order.status}
        disabled={busy}
        onChange={e => {
          const next = e.target.value;
          void run(async () => {
            await api('/admin/orders/' + order.id + '/status?status=' + next, { method: 'PUT' }, true);
            await refresh();
            setNotice(t('تم تحديث حالة الطلب', 'Order status updated'));
          });
        }}
      >{statuses.filter(status => status !== 'CANCELLED' || order.status === status).map(status =>
        <option value={status} key={status}>{statusLabel(status, t)}</option>)}</select>
        {order.status !== 'CANCELLED' && <OrderCancellation key={order.id} orderId={order.id} t={t}
          endpoint={`/admin/orders/${order.id}/cancel`} disabled={busy}
          onCancelled={() => void run(async () => {
            await refresh();
            setNotice(t('تم إلغاء الطلب', 'Order cancelled'));
          })} />}
      </> : undefined}
    />;
  }
  return <div className="admin-shell"><aside className="admin-sidebar"><div className="workspace-label"><BrandMark className="workspace-icon" /><div><strong>{t('كابيندا للأعمال', 'Kapinda workspace')}</strong><small>{t('إدارة المنصة', 'ADMINISTRATION')}</small></div></div><span className="sidebar-caption">{t('مساحة العمل', 'WORKSPACE')}</span><nav aria-label={t('إدارة المنصة', 'Admin navigation')}>{([
    ['overview', 'grid', t('نظرة عامة', 'Overview')], ['orders', 'orders', t('الطلبات', 'Orders')], ['restaurants', 'food', t('المطاعم', 'Restaurants')], ['users', 'user', t('المستخدمون', 'Users')], ['discount-codes', 'gift', t('أكواد الخصم', 'Discount codes')], ['offers', 'gift', t('العروض', 'Offers')], ['settings', 'settings', t('الإعدادات', 'Settings')],
  ] as const).map(([key, icon, label]) => <button
    className={section === key || (key === 'restaurants' && ['menu', 'restaurant-form'].includes(section)) ? 'selected' : ''}
    key={key}
    onClick={() => go(key)}
  ><span><Icon name={icon} size={20} /></span>{label}{key === 'orders' && <b>{loaded ? active.length : '—'}</b>}</button>)}</nav><div className="sidebar-note"><span>✦</span><h3>{t('كل طلب بيفرق.', 'Every order matters.')}</h3><p>{t('مطاعم محلية وتجربة أحسن لأهل مدينتنا.', 'Local restaurants. Better days for our neighbourhood.')}</p></div><small className="sidebar-location">⌖ {t('القناطر الخيرية', 'Al Qanater El Khayria')}</small></aside>
    <section className="admin-main">{!(section === 'users' && adminUserId) && <div className="dashboard-top"><div>{!['users', 'settings', 'offers'].includes(section) && <span className="eyebrow">{t('مساحة العمل / ', 'WORKSPACE / ')}{section === 'overview' ? t('نظرة عامة', 'OVERVIEW') : section === 'orders' ? t('الطلبات', 'ORDERS') : t('المطاعم', 'RESTAURANTS')}</span>}<h1>{title}</h1>{!['users', 'settings', 'offers'].includes(section) && <p className="muted">{section === 'overview' ? t('أهلاً بيك. دي آخر أخبار مطاعمنا وطلباتنا.', 'Welcome back. Here’s how your neighbourhood is doing.') : t('تفاصيل منظمة، وقرارات أسهل.', 'The right details, right where you need them.')}</p>}</div><div className={section === 'users' ? 'dashboard-actions users-actions' : 'dashboard-actions'}>{!['overview', 'restaurant-form', 'users', 'settings', 'offers', 'discount-codes'].includes(section) && <button className="primary" onClick={addRestaurant}>+ {t('إضافة مطعم', 'Add restaurant')}</button>}</div></div>}
      {error && <div className="alert" role="alert">{error}</div>}{notice && <p className="success-note" role="status">✓ {notice}</p>}{busy && !loaded && <p className="muted" role="status">{t('جاري تحميل مساحة العمل…', 'Loading your workspace…')}</p>}
      {section === 'settings' && <div className="settings-layout"><div className="admin-settings-grid"><SupportSettings t={t} /><ServiceFeeSettings t={t} /></div><HomeSettingsEditor t={t} /><NotificationComposer t={t} /></div>}
      {section === 'offers' && <HomeOffers t={t} restaurants={restaurants}
        onMenuOfferChange={(storeId, item) => setRestaurants(current => current.map(store => store.id === storeId
          ? { ...store, menu: store.menu.map(row => row.id === item.id ? item : row) } : store))} />}
      {section === 'discount-codes' && <DiscountCodeAdmin t={t} />}
      {section === 'users' && <UserAccess t={t} restaurants={restaurants} actorUid={actorUid} actorRole={actorRole} />}
      {section === 'overview' && loaded && <AdminOverview orders={orders} t={t} money={money} />}
      {section === 'orders' && loaded && orderTable(orders)}
      {section === 'restaurants' && <ManagedRestaurantList
        restaurants={restaurants} categories={restaurantCategories} t={t} money={money}
        endpoint="/admin/restaurants" loaded={loaded} busy={busy} showPriority
        onChanged={async () => { await refresh(); onChange(); }}
        renderActions={r => <>
          <button type="button" className="primary" disabled={busy} onClick={() => {
            setMenuRestaurant(r.id);
            setMenuItem(null);
            go('menu');
          }}>{t('إدارة القائمة', 'Manage menu')}</button>
          <button type="button" disabled={busy} onClick={() => {
            setEditing(r);
            go('restaurant-form');
          }}>{t('تعديل', 'Edit')}</button>
          <EditorButton icon="trash" className="danger" disabled={busy} label={`${t('حذف', 'Delete')} ${r.name}`}
            onClick={() => {
              if (window.confirm(t(`حذف ${r.name} وقائمة الطعام؟`, `Delete ${r.name} and its menu?`))) void run(async () => {
                await api(`/admin/restaurants/${r.id}`, { method: 'DELETE' }, true);
                await refresh();
                onChange();
                setNotice(t('تم حذف المطعم', 'Restaurant deleted'));
              });
            }} />
        </>}
      />}
      {section === 'restaurant-form' && (!editingId || editing) && <EditorForm t={t} error={error} className="panel form centered-restaurant-form" key={editing?.id || 'new'} onSubmit={saveRestaurant}>
        <RestaurantDetailsFields t={t} restaurant={editing} allowCreateCategory admin />
        <div className="form-actions">
          <EditorButton icon="close" label={t('إلغاء', 'Cancel')} disabled={busy} onClick={() => go('restaurants')} />
          <EditorButton icon="save" type="submit" className="primary" disabled={busy} label={editing ? t('حفظ التعديلات', 'Save changes') : t('إنشاء المطعم', 'Create restaurant')} />
        </div>
      </EditorForm>}
      {section === 'menu' && currentRestaurant && <><button className="text-button" onClick={() => go('restaurants')}>↗ {t('العودة للمطاعم', 'Back to restaurants')}</button><BulkMenuEditor
        restaurant={currentRestaurant}
        key={menuRestaurant}
        t={t}
        endpoint={`/admin/restaurants/${menuRestaurant}`}
        onChanged={async () => {
          await refresh();
          onChange();
        }}
      /><div className="menu-management-layout"><div className="panel"><div className="section-heading"><h2>{t('قائمة الطعام', 'The menu')}</h2><EditorButton icon="plus" label={t('إضافة صنف جديد', 'Add new item')}
        className="primary"
        disabled={busy}
        onClick={() => {
          setMenuItem(null);
          setError('');
          setProductFormOpen(true);
        }}
      /><span className="member-tag">{currentRestaurant.menu.length} {t('صنف', 'items')}</span></div>{!currentRestaurant.menu.length && <div className="empty">{t('اضغط إضافة صنف جديد لبدء المنيو.', 'Click Add new product to start your menu.')}</div>}<ManagedMenuCategories
          restaurant={currentRestaurant}
          t={t}
          endpoint={`/admin/restaurants/${menuRestaurant}`}
          onDeleted={async () => {
            await refresh();
            onChange();
          }}
          renderItem={(item, index) => <DishCard
            key={item.id}
            item={item}
            index={index}
            fallback={foodEmoji(currentRestaurant.category)}
            price={money(item.price)}
          ><div className="button-row menu-item-actions"><ActivationControl iconOnly
            active={item.active}
            name={item.name}
            endpoint={`/admin/restaurants/${menuRestaurant}/menu/${item.id}`}
            t={t}
            disabled={busy}
            onChanged={async () => {
              await refresh();
              onChange();
            }}
          /><EditorButton icon="edit" label={t('تعديل الصنف', 'Edit item')} disabled={busy} onClick={() => {
            setMenuItem(item);
            setError('');
            setProductFormOpen(true);
          }} /><EditorButton icon="trash" label={t('حذف الصنف', 'Delete item')}
            className="danger"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('حذف الصنف؟', 'Delete this dish?'))) void run(async () => {
                await api(`/admin/restaurants/${menuRestaurant}/menu/${item.id}`, { method: 'DELETE' }, true);
                if (menuItem?.id === item.id) setMenuItem(null);
                await refresh();
                onChange();
                setNotice(t('تم حذف الصنف', 'Dish deleted'));
              });
            }} /></div></DishCard>}
        /></div>{productFormOpen && <ProductFormDialog t={t} busy={busy} onClose={() => setProductFormOpen(false)}><EditorForm t={t} error={error} key={menuItem?.id || 'new'} onSubmit={saveMenu}>
          <h2>{menuItem ? t('تعديل الصنف', 'Edit item') : t('إضافة صنف', 'Add item')}</h2>
          <MenuItemFields item={menuItem} restaurant={currentRestaurant} t={t} endpoint={"/admin/restaurants/" + menuRestaurant}
            onChanged={async () => { await refresh(); onChange(); }} />
          <div className="form-actions">
            <EditorButton icon="close" label={t('إلغاء', 'Cancel')} disabled={busy} onClick={() => setProductFormOpen(false)} />
            <EditorButton icon="save" label={t('حفظ الصنف', 'Save item')} type="submit" className="primary" disabled={busy} />
          </div>
        </EditorForm></ProductFormDialog>}</div></>}
    </section></div>;
}
