import { useRef, useState, type FormEvent } from 'react';
import { signOut, type User } from 'firebase/auth';
import { api, auth } from './api';
import Avatar from './Avatar';
import Icon from './Icon';
import PushSettings from './PushSettings';
import { roleLabel } from './UserAccess';
import type { Translate } from './Orders';
import type { Account } from './types';
import './profile.css';

type Props = {
  user: User;
  account: Account | null;
  t: Translate;
  onSaved: (account: Account) => void;
  onOrders: () => void;
  ordersLabel: string;
  onLocations: () => void;
  savedLocationCount?: number;
  editOnOpen?: boolean;
  onRemoved: () => void;
  onLogout: () => void;
};

export default function Profile({ user, account, t, onSaved, onOrders, ordersLabel, onLocations, savedLocationCount, editOnOpen = false, onRemoved, onLogout }: Props) {
  const [editing, setEditing] = useState(editOnOpen);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [removeError, setRemoveError] = useState('');
  const [saved, setSaved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const name = account?.displayName || user.displayName || '';
  const email = account?.email || user.email || '';
  const phone = account?.phoneNumber || user.phoneNumber || '';
  const missing = t('غير مضاف', 'Not added');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const next = await api<Account>('/account/me', {
        method: 'PUT',
        body: JSON.stringify({ displayName: String(data.get('name')).trim(), phoneNumber: String(data.get('phone')).trim() }),
      }, true);
      onSaved(next);
      setEditing(false);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('تعذّر حفظ البيانات.', 'Could not save your details.'));
    } finally {
      setSaving(false);
    }
  }

  async function removeAccount() {
    setRemoving(true);
    setRemoveError('');
    try {
      await api('/account/me', { method: 'DELETE' }, true);
      if (auth?.currentUser?.uid === user.uid) await signOut(auth);
      onRemoved();
    } catch {
      setRemoveError(t('تعذّر إكمال حذف الحساب. حاول مرة أخرى.', 'Could not complete account removal. Try again.'));
    } finally {
      setRemoving(false);
    }
  }

  return <section className="page citrus-profile">
    <h1>{t('حسابي', 'My account')}</h1>
    <header className="citrus-profile-hero">
      <Avatar uid={user.uid} large />
      <div>
        <h2>{name || t('أهلاً بيك', 'Welcome home')}</h2>
        {(email || phone) && <bdi>{email || phone}</bdi>}
        {account && account.role !== 'CUSTOMER' && <small>{roleLabel(account.role, t)}</small>}
      </div>
    </header>

    {account && <div className="citrus-profile-shortcuts">
      <button type="button" onClick={onOrders}><Icon name="orders" size={27} />{ordersLabel}</button>
      <button
        type="button"
        aria-expanded={notificationsOpen}
        aria-controls="profile-notifications"
        onClick={() => setNotificationsOpen(open => !open)}
      >
        <Icon name="bell" size={27} />{t('الإشعارات', 'Notifications')}
      </button>
    </div>}
    {account && <div id="profile-notifications" hidden={!notificationsOpen}>
      {notificationsOpen && <PushSettings t={t} manage />}
    </div>}

    <section className="panel citrus-profile-details" aria-labelledby="profile-details-title">
      <div className="citrus-profile-heading">
        <h2 id="profile-details-title">{t('بياناتك الشخصية', 'Personal details')}</h2>
        {account && !editing && <button type="button" className="text-button" onClick={() => {
          setEditing(true);
          setSaved(false);
          setError('');
        }}>
          <Icon name="edit" size={17} />{t('تعديل', 'Edit')}
        </button>}
      </div>
      {editing ? <form className="form citrus-profile-form" onSubmit={save}>
        <label>{t('الاسم بالكامل', 'Full name')}
          <input name="name" defaultValue={name} required maxLength={100} autoComplete="name" />
        </label>
        <label>{t('رقم الموبايل', 'Phone number')}
          <input
            name="phone"
            type="tel"
            defaultValue={phone}
            required
            minLength={10}
            maxLength={20}
            pattern="[+0-9 \(\)\-]{10,20}"
            autoComplete="tel"
            dir="ltr"
          />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="citrus-profile-buttons">
          <button type="button" disabled={saving} onClick={() => setEditing(false)}>{t('إلغاء', 'Cancel')}</button>
          <button className="primary" disabled={saving}>{saving ? t('جاري الحفظ…', 'Saving…') : t('حفظ التغييرات', 'Save changes')}</button>
        </div>
      </form> : <dl className="citrus-profile-fields">
        <div><Icon name="user" /><div><dt>{t('الاسم بالكامل', 'Full name')}</dt><dd>{name || missing}</dd></div></div>
        {email && <div><Icon name="lock" /><div><dt>{t('البريد الإلكتروني', 'Email address')}</dt><dd><bdi>{email}</bdi></dd></div></div>}
        <div><Icon name="phone" /><div><dt>{t('رقم الموبايل', 'Phone number')}</dt><dd><bdi>{phone || missing}</bdi></dd></div></div>
      </dl>}
      {saved && <p className="success-note" role="status">{t('تم حفظ بياناتك', 'Your details are saved')}</p>}
    </section>

    {account && <button type="button" className="citrus-profile-locations" onClick={onLocations}>
      <span className="citrus-profile-location-icon"><Icon name="pin" /></span>
      <span className="citrus-profile-location-label">{t('الأماكن المحفوظة', 'Saved locations')}</span>
      {savedLocationCount !== undefined && <small>{savedLocationCount}</small>}
      <Icon name="arrow" size={18} />
    </button>}

    <div className="panel citrus-profile-actions">
      <button type="button" onClick={onLogout}><Icon name="logout" />{t('تسجيل الخروج', 'Sign out')}</button>
      {account && <button
        type="button"
        className="citrus-profile-danger"
        onClick={() => {
          setRemoveError('');
          dialog.current?.showModal();
        }}
      >
        <Icon name="trash" />{t('حذف الحساب', 'Remove account')}
      </button>}
    </div>

    <dialog
      ref={dialog}
      className="panel citrus-profile-dialog"
      aria-labelledby="remove-account-title"
      aria-describedby="remove-account-description"
      onCancel={event => { if (removing) event.preventDefault(); }}
    >
      <h2 id="remove-account-title">{t('حذف حسابك؟', 'Remove your account?')}</h2>
      <p id="remove-account-description">{t('سيتم حذف بيانات ملفك الشخصي ومفضلاتك وأماكنك المحفوظة، وتسجيل خروجك. تحتفظ كابيندا بسجلات الطلبات. لا يمكن التراجع عن الحذف.', 'Your profile, favorites, and saved locations will be removed and you’ll be signed out. Kapinda keeps order records. Account removal is permanent.')}</p>
      {removeError && <p className="alert" role="alert">{removeError}</p>}
      <div className="citrus-profile-buttons">
        <button type="button" autoFocus disabled={removing} onClick={() => dialog.current?.close()}>{t('إلغاء', 'Cancel')}</button>
        <button type="button" className="citrus-profile-confirm" disabled={removing} onClick={() => void removeAccount()}>
          {removing ? t('جاري الحذف…', 'Removing…') : t('حذف الحساب', 'Remove account')}
        </button>
      </div>
    </dialog>
  </section>;
}
