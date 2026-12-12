import EditorButton from './EditorButton';
import EditorForm from './EditorForm';
import MenuItemFields, { readMenuItemFields } from './MenuItemFields';
import RestaurantDetailsFields, { readRestaurantDetails } from './RestaurantDetailsFields';
import DiscountCodeAdmin from './DiscountCodeAdmin';
import HomeSettingsEditor from './HomeSettings';
import OrderWorkspace from './OrderWorkspace';
import useRestaurantCategories from './useRestaurantCategories';
import { restaurantCategoryLabel } from './restaurantCategories';
import ProductFormDialog from './ProductFormDialog';
import ActivationControl from './ActivationControl';
import BulkMenuEditor from './BulkMenuEditor';
import DishCard from './DishCard';
import DeliveryAreas from './DeliveryAreas';
import { ManagedMenuCategories } from './MenuCategory';
import SupportSettings from './SupportSettings';
import RestaurantImage from './RestaurantImage';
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
type Section = 'overview' | 'orders' | 'restaurants' | 'restaurant-form' | 'menu' | 'users' | 'settings' | 'delivery-areas' | 'discount-codes';
export default function Admin({ t, money, onChange, actorUid, actorRole }: Props) {
  const { categories: restaurantCategories, reload: reloadCategories } = useRestaurantCategories();
  const [requestedSection, setSection] = useHistoryState<Section | 'deliveries'>('admin', 'overview');
  const section = requestedSection === 'deliveries' ? 'orders' : requestedSection;
  const [orders, setOrders] = useState<Order[]>([]), [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false);
  const [, setStaffOrder] = useHistoryState('staffOrder', '');
  const [editingId, setEditingId] = useHistoryState<string>('editRestaurant', '');
  const editing = restaurants.find(r => r.id === editingId) || null;
  const setEditing = (value: Restaurant | null) => setEditingId(value?.id || '');
  const [menuRestaurant, setMenuRestaurant] = useHistoryState<string>('menuRestaurant', '');
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [menuItem, setMenuItem] = useState<MenuItem | null>(null), [search, setSearch] = useState('');
  async function refresh() {
    const [nextOrders, nextRestaurants] = await Promise.all([api<Order[]>('/admin/orders', {}, true), api<Restaurant[]>('/admin/restaurants', {}, true)]);
    await reloadCategories();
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
    setStaffOrder('');
    setSection(next);
    setSearch('');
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
  const active = orders.filter(activeOrder), completed = orders.filter(o => o.status === 'DELIVERED');
  const sales = completed.reduce((sum, o) => sum + o.total, 0);
  const filteredRestaurants = restaurants.filter(r => `${r.name} ${r.category} ${restaurantCategoryLabel(r.category, restaurantCategories, t)}`.toLowerCase().includes(search.toLowerCase()));
  const currentRestaurant = restaurants.find(r => r.id === menuRestaurant);
  const title = section === 'discount-codes' ? t('أكواد الخصم', 'Discount codes') : section === 'delivery-areas' ? t('مناطق التوصيل', 'Delivery Areas') : section === 'settings' ? t('الإعدادات', 'Settings') : section === 'users' ? t('المستخدمون', 'Users') : section === 'overview' ? t('كل حاجة تحت عينك.', 'A little clarity. A lot of possibility.') : section === 'orders' ? t('إدارة الطلبات', 'Order management') : section === 'restaurants' ? t('مطاعمنا المحلية', 'Our local favourites') : section === 'menu' ? currentRestaurant?.name || t('إدارة المنيو', 'Menu management') : editing ? t('تعديل المطعم', 'Edit restaurant') : t('مطعم جديد، حكاية جديدة.', 'A new restaurant. A new favourite.');
  function orderTable(list: Order[]) {
    return <OrderWorkspace
      key={section}
      orders={list}
      t={t}
      money={money}
      filters={section === 'orders'}
      action={section === 'orders' && actorRole === 'ADMIN' ? order => <select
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
      >{statuses.map(s => <option value={s} key={s}>{statusLabel(s, t)}</option>)}</select> : undefined}
    />;
  }
  return <div className="admin-shell"><aside className="admin-sidebar"><div className="workspace-label"><BrandMark className="workspace-icon" /><div><strong>{t('كابيندا للأعمال', 'Kapinda workspace')}</strong><small>{t('إدارة المنصة', 'ADMINISTRATION')}</small></div></div><span className="sidebar-caption">{t('مساحة العمل', 'WORKSPACE')}</span><nav aria-label={t('إدارة المنصة', 'Admin navigation')}>{([
    ['overview', '◫', t('نظرة عامة', 'Overview')], ['orders', '▤', t('الطلبات', 'Orders')], ['restaurants', '⌂', t('المطاعم', 'Restaurants')], ['users', '♙', t('المستخدمون', 'Users')], ['delivery-areas', '◎', t('مناطق التوصيل', 'Delivery Areas')], ['discount-codes', '%', t('أكواد الخصم', 'Discount codes')], ['settings', '⚙', t('الإعدادات', 'Settings')],
  ] as const).map(([key, icon, label]) => <button
    className={section === key || (key === 'restaurants' && ['menu', 'restaurant-form'].includes(section)) ? 'selected' : ''}
    key={key}
    onClick={() => go(key)}
  ><span>{icon}</span>{label}{key === 'orders' && <b>{loaded ? active.length : '—'}</b>}</button>)}</nav><div className="sidebar-note"><span>✦</span><h3>{t('كل طلب بيفرق.', 'Every order matters.')}</h3><p>{t('مطاعم محلية وتجربة أحسن لأهل مدينتنا.', 'Local restaurants. Better days for our neighbourhood.')}</p></div><small className="sidebar-location">⌖ {t('القناطر الخيرية', 'Al Qanater El Khayria')}</small></aside>
    <section className="admin-main"><div className="dashboard-top"><div>{section !== 'users' && <span className="eyebrow">{t('مساحة العمل / ', 'WORKSPACE / ')}{section === 'overview' ? t('نظرة عامة', 'OVERVIEW') : section === 'orders' ? t('الطلبات', 'ORDERS') : t('المطاعم', 'RESTAURANTS')}</span>}<h1>{title}</h1>{section !== 'users' && <p className="muted">{section === 'overview' ? t('أهلاً بيك. دي آخر أخبار مطاعمنا وطلباتنا.', 'Welcome back. Here’s how your neighbourhood is doing.') : t('تفاصيل منظمة، وقرارات أسهل.', 'The right details, right where you need them.')}</p>}</div><div className={section === 'users' ? 'dashboard-actions users-actions' : 'dashboard-actions'}>{!['restaurant-form', 'users', 'settings', 'delivery-areas', 'discount-codes'].includes(section) && <button className="primary" onClick={addRestaurant}>+ {t('إضافة مطعم', 'Add restaurant')}</button>}</div></div>
      {error && <div className="alert" role="alert">{error}</div>}{notice && <p className="success-note" role="status">✓ {notice}</p>}{busy && !loaded && <p className="muted" role="status">{t('جاري تحميل مساحة العمل…', 'Loading your workspace…')}</p>}
      {section === 'settings' && <><SupportSettings t={t} /><HomeSettingsEditor t={t} restaurants={restaurants} /></>}
      {section === 'discount-codes' && <DiscountCodeAdmin t={t} restaurants={restaurants} />}
      {section === 'delivery-areas' && <DeliveryAreas t={t} />}
      {section === 'users' && <UserAccess t={t} restaurants={restaurants} actorUid={actorUid} actorRole={actorRole} />}
      {section === 'overview' && <><div className="stats-grid">{[
        [t('طلبات المنصة', 'Platform orders'), loaded ? String(orders.length) : '—', '▤', t('كل العملاء على المنصة', 'Across all customers')],
        [t('طلبات قيد التنفيذ', 'In progress'), loaded ? String(active.length) : '—', '◷', t('محتاجة متابعتك', 'A little attention goes a long way')],
        [t('المطاعم', 'Local restaurants'), loaded ? String(restaurants.length) : '—', '⌂', t('شركاؤنا في المدينة', 'Our neighbourhood partners')],
        [t('قيمة الطلبات المكتملة', 'Delivered order value'), loaded ? money(sales) : '—', '↗', t('تشمل رسوم التوصيل', 'Includes delivery fees')],
      ].map(([label, value, icon, hint], i) => <article className={`stat-card stat-${i}`} key={label}><div><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{hint}</small></article>)}</div><div className="dashboard-feature"><div><span className="eyebrow">{t('القناطر بتكبر بينا', 'GOOD THINGS GROW LOCALLY')}</span><h2>{t('افتح الباب لطعم جديد.', 'Make room for a new favourite.')}</h2><p>{t('ضيف مطعم محلي، جهز المنيو، وخليه أقرب لعملائه.', 'Bring another local restaurant and its menu to the neighbourhood.')}</p><button onClick={addRestaurant}>{t('إضافة مطعم جديد', 'Add a new restaurant')} ↗</button></div><span aria-hidden="true">⌂</span></div><div className="section-heading dashboard-section-title"><div><h2>{t('آخر الطلبات', 'Latest orders')}</h2><p className="muted">{t('آخر ٥ طلبات على المنصة', 'The five most recent orders')}</p></div><button className="text-button" onClick={() => go('orders')}>{t('عرض كل الطلبات', 'View all orders')} ↗</button></div>{loaded && orderTable(orders.slice(0, 5))}</>}
      {section === 'orders' && loaded && orderTable(orders)}
      {section === 'restaurants' && <><div className="toolbar"><label className="search"><span>⌕</span><input
        value={search}
        onChange={e => setSearch(e.target.value)}
        aria-label={t('البحث في المطاعم', 'Search restaurants')}
        placeholder={t('دور على مطعم أو تصنيف…', 'Find a restaurant or category…')}
      /></label><span className="muted">{filteredRestaurants.length} {t('مطعم', 'restaurants')}</span></div><div className="admin-restaurant-grid">{filteredRestaurants.map((r, index) => <article className="managed-restaurant" key={r.id}><div className={`managed-art art-${index % 4}`}><RestaurantImage src={r.details?.photoUrl} name={r.name} fallback={foodEmoji(r.category)} /></div><div className="managed-body"><h3>{r.name}</h3><span className="managed-category">{t("الأولوية", "Priority")}: {r.details?.priority ?? 3}</span><span className="managed-category">{restaurantCategoryLabel(r.category, restaurantCategories, t)}</span><ActivationControl
        active={r.active}
        name={r.name}
        endpoint={`/admin/restaurants/${r.id}`}
        t={t}
        disabled={busy}
        onChanged={async () => {
          await refresh();
          onChange();
        }}
      /><p className="muted">{r.menu.length} {t('صنف بالمنيو', 'menu items')} · ◷ {r.deliveryTime}</p><div className="managed-meta"><span>{t('الحد الأدنى', 'Minimum order')}</span><strong>{money(r.minimumOrder)}</strong></div><div className="button-row"><button className="primary" disabled={busy} onClick={() => {
        setMenuRestaurant(r.id);
        setMenuItem(null);
        go('menu');
      }}>{t('إدارة المنيو', 'Manage menu')}</button><button disabled={busy} onClick={() => {
        setEditing(r);
        go('restaurant-form');
      }}>{t('تعديل', 'Edit')}</button><button
        className="danger"
        disabled={busy}
        aria-label={`${t('حذف', 'Delete')} ${r.name}`}
        onClick={() => {
          if (window.confirm(t(`حذف ${r.name} وكل أصناف المنيو؟`, `Delete ${r.name} and its menu?`))) void run(async () => {
            await api(`/admin/restaurants/${r.id}`, { method: 'DELETE' }, true);
            await refresh();
            onChange();
            setNotice(t('تم حذف المطعم', 'Restaurant deleted'));
          });
        }}
      >×</button></div></div></article>)}</div>{loaded && !filteredRestaurants.length && <div className="empty">{t('لا توجد مطاعم مطابقة. ضيف أول مطعم أو غيّر البحث.', 'No restaurants match. Add your first restaurant or try another search.')}</div>}</>}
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
