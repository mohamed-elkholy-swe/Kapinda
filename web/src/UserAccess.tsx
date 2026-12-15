import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from './api';
import type { Account, Restaurant, Role } from './types';
import type { Translate } from './Orders';
import UserHistory from './UserHistory';
import CustomerRankings from './CustomerRankings';
import Icon from './Icon';
import { assignableRoles, canManageUser } from './permissions';
import useHistoryState from './useHistoryState';
import './managed-restaurants.css';
import './user-access.css';

export function roleLabel(role: Role, t: Translate) {
  return {
    CUSTOMER: t('عميل', 'Customer'), ADMIN: t('مدير النظام', 'Administrator'),
    SUB_ADMIN: t('مدير مساعد', 'Sub administrator'), DELIVERY: t('مندوب توصيل', 'Delivery person'),
    RESTAURANT: t('موظف متجر', 'Restaurant staff'),
  }[role];
}

type Props = { t: Translate; restaurants: Restaurant[]; actorUid?: string; actorRole: Role };
type Section = '' | 'DELIVERY' | 'RESTAURANT' | 'rankings';

export default function UserAccess(props: Props) {
  const { t } = props;
  const [userId, setUserId] = useHistoryState<string>('adminUserId', '');
  const [users, setUsers] = useState<Account[]>([]);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState<Section>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function search(filter: Section) {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ search: query });
      if (filter) params.set('role', filter);
      setUsers(await api<Account[]>(`/admin/users?${params}`, {}, true));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر تحميل المستخدمين', 'Could not load users'));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { void search(''); }, []);

  return <>
    {userId && <UserDetails key={JSON.stringify([props.actorUid, props.actorRole, userId])}
      {...props} uid={userId} onBack={() => setUserId('')}
      onUpdated={account => setUsers(current => current.map(user => user.uid === userId ? account : user)
        .filter(user => !section || user.role === section))} />}
    <div className="user-access" hidden={Boolean(userId)}>
      <div className="categories" aria-label={t('أقسام المستخدمين', 'User sections')} role="group">
        {([
          ['', t('كل المستخدمين', 'All users')],
          ['DELIVERY', t('مندوبي التوصيل', 'Delivery staff')],
          ['RESTAURANT', t('موظفي المتاجر', 'Restaurant staff')],
          ['rankings', t('ترتيب العملاء', 'Customer rankings')],
        ] as const).map(([filter, label]) => <button key={filter} className={section === filter ? 'chosen' : ''}
          aria-pressed={section === filter} disabled={busy} onClick={() => {
            setSection(filter);
            setUsers([]);
            if (filter !== 'rankings') void search(filter);
          }}>{label}</button>)}
      </div>
      {section === 'rankings' ? <CustomerRankings t={t} onOpenUser={setUserId} /> : <>
        {error && <p className="alert" role="alert">{error}</p>}
        <form className="managed-list-toolbar user-search" onSubmit={event => {
          event.preventDefault();
          void search(section);
        }}>
          <label className="managed-list-search">
            <Icon name="search" size={20} />
            <input type="search" aria-label={t('البحث عن مستخدم', 'Find a user')} value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t('ابحث بالاسم أو البريد أو رقم الهاتف', 'Search by name, email or phone')} />
          </label>
          <button className="primary" disabled={busy}>{t('بحث', 'Search')}</button>
        </form>
        <div className="panel people-list user-directory" aria-busy={busy}>
          {busy ? <p role="status">{t('جارٍ تحميل المستخدمين', 'Loading users…')}</p>
            : !users.length && !error && <p className="muted">{t('لا يوجد مستخدمون', 'No users found.')}</p>}
          {users.map(user => <button type="button" className="person-row" key={user.uid}
            disabled={busy || !user.uid} onClick={() => { if (user.uid) setUserId(user.uid); }}>
            <span className="person-initial">{initial(user)}</span>
            <span>
              <strong><bdi>{user.displayName || user.email || t('حساب بدون اسم', 'Unnamed account')}</bdi></strong>
              {user.displayName && user.email && <small><bdi>{user.email}</bdi></small>}
              <small><bdi>{user.phoneNumber || '—'}</bdi> · {roleLabel(user.role, t)}</small>
            </span>
            <Icon name="arrow" size={18} className="user-forward-icon" />
          </button>)}
        </div>
      </>}
    </div>
  </>;
}

function initial(user: Account) {
  return (user.displayName || user.email || '?').slice(0, 1).toUpperCase();
}

function UserDetails({ t, uid, restaurants, actorUid, actorRole, onBack, onUpdated }: Props & {
  uid: string; onBack: () => void; onUpdated: (user: Account) => void;
}) {
  const [user, setUser] = useState<Account>();
  const [tab, setTab] = useState<'history' | 'access'>('history');
  const [role, setRole] = useState<Role>('CUSTOMER');
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const endpoint = `/admin/users/${encodeURIComponent(uid)}`;

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    let active = true;
    api<Account>(endpoint, {}, true).then(account => {
      if (!active) return;
      setUser(account);
      setRole(account.role);
      setIds(account.restaurantIds ?? []);
    }).catch(e => {
      if (active) setError(e instanceof Error ? e.message : t('تعذّر تحميل بيانات المستخدم', 'Could not load user details'));
    });
    return () => { active = false; };
  }, [endpoint, retry]);

  const locked = user ? !canManageUser(actorRole, user.role) : true;
  const ownAccount = uid === actorUid;
  const assignedIds = ids.filter(id => restaurants.some(restaurant => restaurant.id === id));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!user || locked || ownAccount || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await api<Account>(endpoint + '/access', {
        method: 'PUT', body: JSON.stringify({ role, restaurantIds: role === 'RESTAURANT' ? assignedIds : [] }),
      }, true);
      setUser(updated);
      setRole(updated.role);
      setIds(updated.restaurantIds ?? []);
      onUpdated(updated);
      setNotice(t('تم حفظ الصلاحيات', 'Access saved'));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر حفظ الصلاحيات', 'Could not save access'));
    } finally {
      setSaving(false);
    }
  }

  return <section className="user-details user-detail-screen" aria-labelledby="admin-user-heading">
    <button type="button" className="text-button user-detail-back" disabled={saving} onClick={onBack}>
      <Icon name="arrow" size={18} />{t('العودة إلى المستخدمين', 'Back to users')}
    </button>
    <header className="panel user-profile-summary">
      <span className="person-initial">{user ? initial(user) : <Icon name="user" size={20} />}</span>
      <div>
        <h1 id="admin-user-heading" ref={heading} tabIndex={-1}><bdi>{user?.displayName || user?.email
          || t('بيانات المستخدم', 'User details')}</bdi></h1>
        {user && <div className="user-profile-meta">
          <span>{roleLabel(user.role, t)}</span>
          <span>{user.status === 'ACTIVE' ? t('نشط', 'Active') : user.status}</span>
          {user.email && <bdi>{user.email}</bdi>}
          {user.phoneNumber && <bdi>{user.phoneNumber}</bdi>}
        </div>}
      </div>
    </header>
    {error && <p className="alert" role="alert">{error}</p>}
    {notice && <p className="success-note" role="status">{notice}</p>}
    {!user ? (error
      ? <button type="button" onClick={() => { setError(''); setRetry(value => value + 1); }}>{t('إعادة المحاولة', 'Retry')}</button>
      : <p role="status">{t('جارٍ تحميل بيانات المستخدم', 'Loading user details…')}</p>) : <>
      <div className="categories" role="group" aria-label={t('بيانات المستخدم', 'User details')}>
        <button type="button" className={tab === 'history' ? 'chosen' : ''} aria-pressed={tab === 'history'}
          disabled={saving} onClick={() => setTab('history')}>{t('سجل الطلبات', 'Order history')}</button>
        <button type="button" className={tab === 'access' ? 'chosen' : ''} aria-pressed={tab === 'access'}
          disabled={saving} onClick={() => setTab('access')}>{t('الدور والصلاحيات', 'Role and access')}</button>
      </div>
      {tab === 'history' ? <UserHistory key={JSON.stringify([user.role, user.restaurantIds])} user={user} t={t} /> :
        <form className="panel form" onSubmit={save}>
          <h2>{t('الدور والصلاحيات', 'Role and access')}</h2>
          <label>{t('الدور', 'Role')}
            <select value={role} disabled={saving || locked || ownAccount} onChange={event => setRole(event.target.value as Role)}>
              {(locked ? [user.role] : assignableRoles(actorRole)).map(value => <option key={value} value={value}>{roleLabel(value, t)}</option>)}
            </select>
          </label>
          {locked && <p className="muted">{t('تعديل صلاحيات حساب المدير متاح لمدير النظام فقط.', 'Only a full administrator can change an Administrator account.')}</p>}
          {ownAccount && <p className="muted">{t('صلاحيات حسابك الحالي محمية.', 'Your current account access is protected.')}</p>}
          {role === 'RESTAURANT' && <fieldset className="assignment-picker" disabled={saving || locked || ownAccount}>
            <legend>{t('المتاجر التي يمكن للمستخدم إدارتها', 'Stores this person can manage')}</legend>
            {restaurants.map(restaurant => <label key={restaurant.id}>
              <input type="checkbox" checked={ids.includes(restaurant.id)} onChange={event =>
                setIds(current => event.target.checked ? [...current, restaurant.id] : current.filter(id => id !== restaurant.id))} />
              <span>{restaurant.name}<small>{restaurant.category}</small></span>
            </label>)}
            {!restaurants.length && <p className="muted">{t('لا توجد متاجر متاحة للتعيين', 'No stores available to assign.')}</p>}
          </fieldset>}
          <button className="primary" disabled={saving || locked || ownAccount || (role === 'RESTAURANT' && !assignedIds.length)}>
            {t('حفظ الصلاحيات', 'Save access')}
          </button>
        </form>}
    </>}
  </section>;
}
