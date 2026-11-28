import OrderingNotice from './OrderingNotice';
import { orderingIsOpen, orderingNoticeAr, orderingNoticeEn, localizeOrderingMessage } from './orderingHours';
import { authErrorMessage } from './authErrors';
import HomeBrowse from './HomeBrowse';
import Icon from './Icon';
import RestaurantOrders from './RestaurantOrders';
import NotificationBell from './NotificationBell';
import PushPrompt from './PushPrompt';
import { pushPreference } from './pushPreference';
import { disablePush, enablePush, pushEnabled, pushSupported } from './push';
import useHistoryState from './useHistoryState';
import useAutoRefresh from './useAutoRefresh';
import RestaurantImage from './RestaurantImage';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from 'firebase/auth';
import { api, auth } from './api';
import { statuses, type Account, type Line, type Order, type Restaurant, type RestaurantSummary } from './types';
import Admin from './Admin';
import Avatar from './Avatar';
import BrandMark from './BrandMark';

import { isAdministrator, canUseDelivery, canManageRestaurants } from './permissions';
import { foodEmoji } from './visuals';
import Profile from './Profile';
import Orders from './Orders';
import RestaurantPage from './RestaurantPage';
import Delivery from './Delivery';
import RestaurantWorkspace from './RestaurantWorkspace';
import { diagnostic, errorCode } from './diagnostics';

export default function App() {
  const [orderingOpen, setOrderingOpen] = useState(() => orderingIsOpen());
  useEffect(() => {
    const refresh = () => setOrderingOpen(orderingIsOpen());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const [adminSection,setAdminSection]=useHistoryState<string>('admin','overview');
  const [,setDeliveryTab]=useHistoryState<string>('deliveries','available');
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const t = (ar: string, en: string) => lang === 'ar' ? ar : en;
  const money = (n: number) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format(n);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [restaurantId, setRestaurantId] = useHistoryState<string>('restaurant', '');
  const [restaurantCache, setRestaurantCache] = useState<Record<string, Restaurant>>({});
  const selected = restaurantCache[restaurantId] || null;
  const [menuError, setMenuError] = useState('');
  const [menuRequest, setMenuRequest] = useState(0);
  const setSelected = (restaurant: { id: string } | null) => setRestaurantId(restaurant?.id || '');
  const [cart, setCart] = useState<Line[]>([]);
  const [view, setView] = useHistoryState<'browse' | 'cart' | 'track' | 'admin' | 'profile' | 'orders' | 'restaurant' | 'delivery' | 'workspace' | 'restaurantOrders' | 'notifications'>('page', 'browse');
  useEffect(()=>{window.scrollTo(0,0);},[view]);
  useEffect(() => {
    if (view !== 'restaurant' || !restaurantId) return;
    let cancelled = false;
    setMenuError('');
    api<Restaurant>(`/restaurants/${encodeURIComponent(restaurantId)}`).then(restaurant => {
      if (!cancelled) setRestaurantCache(cache => ({ ...cache, [restaurantId]: restaurant }));
    }).catch(error => {
      if (cancelled) return;
      setMenuError(message(error));
      setRestaurantCache(cache => {
        const next = { ...cache }; delete next[restaurantId]; return next;
      });
    });
    return () => { cancelled = true; };
  }, [view, restaurantId, menuRequest]);
  useAutoRefresh(async () => {
    setMenuRequest(value => value + 1);
  }, view === 'restaurant' && !!restaurantId);


  const [login, setLogin] = useState(false);
  const [register, setRegister] = useState(false);
  const [authFailure, setAuthFailure] = useState<{ error: unknown } | null>(null);
  useEffect(() => { setAuthFailure(null); }, [login, register]);
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => { setShowPassword(false); }, [login, register]);
  const [user, setUser] = useState<User | null>(null);
  const [pendingEmailUid, setPendingEmailUid] = useState<string>();
  const [verificationFeedback, setVerificationFeedback] = useState('');
  const [resendUntil, setResendUntil] = useState(0);
  const needsEmailVerification = !!user && pendingEmailUid === user.uid;
  const [checkoutAttempted, setCheckoutAttempted] = useState(false);
  const checkoutAccessMessage = !user
    ? t('سجّل الدخول علشان تقدر تكمل طلبك.', 'Sign in to complete your order.')
    : needsEmailVerification
      ? t('أكّد بريدك الإلكتروني علشان تقدر تكمل طلبك.', 'Verify your email to complete your order.')
      : '';
  useEffect(() => {
    if (!resendUntil) return;
    const timer = window.setTimeout(() => setResendUntil(0), Math.max(0, resendUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [resendUntil]);
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    if (view !== 'notifications' || !account) return;
    if (isAdministrator(account.role)) setAdminSection('orders');
    setView(isAdministrator(account.role) ? 'admin' : account.role === 'RESTAURANT' ? 'restaurantOrders' : account.role === 'DELIVERY' ? 'delivery' : 'orders');
  }, [view, account]);
  useEffect(() => {
    if (!user || !account) return;
    const uid = user.uid;
    const refresh = async () => { try { if (await pushSupported() && (pushEnabled(uid) || (pushPreference(uid) === 'enabled' && Notification.permission === 'granted'))) await enablePush(uid, false); } catch { /* The notification panel offers a retry. */ } };
    void refresh(); window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [user?.uid, account?.uid]);
  const [accountError, setAccountError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const submitting = useRef(false);
  useEffect(() => {
    if (!login) return;
    const previous = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]') || []);
    focusable()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setLogin(false); setSelected(null); }
      if (event.key !== 'Tab') return;
      const items = focusable(), first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = originalOverflow; document.removeEventListener('keydown', handleKey); previous?.focus(); };
  }, [login]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  async function loadRestaurants() {
    setLoading(true); setError('');
    try { setRestaurants(await api<RestaurantSummary[]>('/restaurants/summaries')); }
    catch (e) { setError(message(e)); } finally { setLoading(false); }
  }
  useEffect(() => { void loadRestaurants(); }, []);
  useAutoRefresh(async () => { setRestaurants(await api<RestaurantSummary[]>('/restaurants/summaries')); });
  useEffect(() => {
    if (!isAdministrator(account?.role)) return;
    if (view === 'workspace' || view === 'restaurantOrders' || view === 'delivery') {
      setAdminSection(view === 'workspace' ? 'restaurants' : 'orders');
      setView('admin');
    }
  }, [account?.role, view]);
  async function syncAccount(initial = false) {
    setAccountError('');
    diagnostic('account.sync.started');
    const current = auth?.currentUser;
    if (!current) return;
    const uid = current.uid;
    try {
      const token = await current.getIdTokenResult();
      if (current !== auth?.currentUser) return;
      if (token.signInProvider === 'password' && token.claims.email_verified !== true) {
        setAccount(null);
        setPendingEmailUid(uid);
        return;
      }
      setPendingEmailUid(undefined);
    } catch (e) {
      if (current === auth?.currentUser) setAccountError(message(e));
      return;
    }
    try { const result = await api<Account>('/account/me', {}, true); if (uid === auth?.currentUser?.uid) { setAccount(result); setView(current => initial && isAdministrator(result.role) && current === 'browse' ? 'admin' : current === 'admin' && !isAdministrator(result.role) || (current === 'workspace' || current === 'restaurantOrders') && !canManageRestaurants(result.role) || current === 'delivery' && !canUseDelivery(result.role) ? 'browse' : current); diagnostic('account.sync.succeeded'); } }
    catch (e) { if (uid === auth?.currentUser?.uid) { setAccountError(message(e)); diagnostic('account.sync.failed', { code: errorCode(e) }); } }
  }
  useEffect(() => {
    if (!auth) return;
    let hadUser = false;
    return onAuthStateChanged(auth, next => {
      diagnostic(next ? 'auth.state.signed-in' : 'auth.state.signed-out');
      setUser(next); setAccount(null); setAccountError('');
      setPendingEmailUid(undefined);
      setVerificationFeedback('');
      if (next) { hadUser = true; setLogin(false); void syncAccount(true); }
      else { if (hadUser) { setView('browse'); setSelected(null); } hadUser = false; setCart([]); }
    }, e => { diagnostic('auth.state.failed', { code: errorCode(e) }); setAccountError(message(e)); });
  }, []);
  useEffect(() => {
    if (!user) return;
    const refresh = () => { void syncAccount(); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [user?.uid]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  async function action(task: () => Promise<void>, authentication = false) {
    setBusy(true); setError(''); setAuthFailure(null);
    try { await task(); } catch (e) { diagnostic('ui.action.failed', { code: errorCode(e) }); if (authentication) setAuthFailure({ error: e }); else setError(message(e)); } finally { setBusy(false); }
  }
  async function googleSignIn() {
    diagnostic('auth.google.started');
    try {
      if (!auth) throw new Error('Firebase is not configured / إعداد Firebase غير مكتمل');
      await signInWithPopup(auth, new GoogleAuthProvider());
      diagnostic('auth.google.succeeded');
    } catch (e) {
      diagnostic('auth.google.failed', { code: errorCode(e) });
      throw e;
    }
  }
  async function sendVerification(current: User) {
    if (!auth) return;
    setResendUntil(Date.now() + 60_000);
    auth.languageCode = lang;
    try {
      const settings = window.location.hostname === 'kapinda.us' ? { url: window.location.origin } : undefined;
      await sendEmailVerification(current, settings);
      if (auth.currentUser === current) setVerificationFeedback(t('أرسلنا رابط التأكيد. راجع بريدك ومجلد الرسائل غير المرغوب فيها.', 'Verification link sent. Check your inbox and spam folder.'));
    } catch (e) {
      if (auth.currentUser === current) setVerificationFeedback(authErrorMessage(e, t));
    }
  }
  async function checkVerification(current: User) {
    setVerificationFeedback('');
    try {
      await current.reload();
      if (auth?.currentUser !== current) return;
      if (!current.emailVerified) {
        setVerificationFeedback(t('افتح رابط التأكيد في بريدك أولاً.', 'Open the verification link in your email first.'));
        return;
      }
      await current.getIdToken(true);
      if (auth.currentUser === current) await syncAccount(true);
    } catch (e) {
      if (auth?.currentUser === current) setVerificationFeedback(authErrorMessage(e, t));
    }
  }
  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    await action(async () => {
      if (!auth) throw new Error(t('أضف إعدادات Firebase أولاً. راجع ملف README داخل web.', 'Add Firebase settings first. See web/README.md.'));
      const email = String(data.get('email')).trim(), password = String(data.get('password'));
      diagnostic('auth.email.started');
      try {
        if (register) {
          const credential = await createUserWithEmailAndPassword(auth, email, password);
          await sendVerification(credential.user);
        }
        else await signInWithEmailAndPassword(auth, email, password);
        diagnostic('auth.email.succeeded');
      } catch (e) { diagnostic('auth.email.failed', { code: errorCode(e) }); throw e; }
    }, true);
  }
  function add(restaurant: Restaurant, item: Restaurant['menu'][number]) {
    setCart(current => {
      const found = current.find(line => line.restaurantId === restaurant.id && line.menuItemId === item.id);
      return found ? current.map(line => line === found ? { ...line, quantity: line.quantity + 1 } : line) : [...current, { restaurantId: restaurant.id, restaurantName: restaurant.name, menuItemId: item.id, name: item.name, price: item.price, quantity: 1 }];
    });
    setNotice(t('تمت الإضافة إلى السلة', 'Added to your basket'));
  }
  const [deliveryAreas, setDeliveryAreas] = useState<{ name: string; fee: number }[]>([]);
  const [deliveryArea, setDeliveryArea] = useState('');
  const [deliveryAreasFailed, setDeliveryAreasFailed] = useState(false);

  async function loadDeliveryAreas() {
    setDeliveryAreasFailed(false);
    try {
      setDeliveryAreas(await api<{ name: string; fee: number }[]>('/delivery-areas', { cache: 'no-store' }));
    } catch {
      setDeliveryAreasFailed(true);
    }
  }

  useEffect(() => {
    if (view === 'cart') void loadDeliveryAreas();
  }, [view]);

  const deliveryFee = deliveryAreas.find(area => area.name === deliveryArea)?.fee;
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !cart.length) return;
    if (checkoutAccessMessage) {
      setCheckoutAttempted(true);
      return;
    }
    if (!account) return;
    setCheckoutAttempted(false);
    if (!orderingIsOpen()) { setOrderingOpen(false); setError(t(orderingNoticeAr, orderingNoticeEn)); return; }
    const data = new FormData(event.currentTarget);
    const customerName = String(data.get('customerName') || '').trim();
    if (!customerName) { setError(t('اسم العميل مطلوب', 'Customer name is required')); return; }
    submitting.current = true;
    await action(async () => {
      await api<Order>('/orders', { method: 'POST', body: JSON.stringify({ customerName, customerPhone: String(data.get('phone')).trim(), customerAddress: String(data.get('address')).trim(), area: String(data.get('area')).trim(), items: cart.map(({ restaurantId, menuItemId, quantity }) => ({ restaurantId, menuItemId, quantity })) }) }, true);
      setCart([]); setDeliveryArea(''); setView('orders'); setNotice(t('تم تأكيد طلبك بنجاح', 'Your order is confirmed'));
    });
    submitting.current = false;
  }
  return <>
    {user && account?.status === 'ACTIVE' && !login && <PushPrompt key={user.uid} uid={user.uid} t={t}/>}
    <div className="topline">{t('من مطاعم مدينتك، لحد باب بيتك', 'From your local favourites, straight to your door')} <span>{t('القناطر الخيرية', 'Al Qanater El Khayria')}</span></div>
    <header className="header"><button className="brand" onClick={() => { setView('browse'); setSelected(null); }}><BrandMark/><span>{t('كابيندا', 'Kapinda')}<small>{t('طازة ومحلي', 'FRESH & LOCAL')}</small></span></button>
      <nav className={account && account.role!=='CUSTOMER'?'staff-navigation':''} aria-label={t('القائمة الرئيسية','Main navigation')}><button className={view === 'browse' ? 'active' : ''} onClick={() => setView('browse')}>{t('المطاعم','Restaurants')}</button>{account?.role!=='RESTAURANT' && !isAdministrator(account?.role) && <button className={view === 'orders' || view === 'track' ? 'active' : ''} onClick={() => { if (user) setView(account?.role==='RESTAURANT'?'restaurantOrders':'orders'); else { setError(''); setLogin(true); } }}>{t('تابع طلباتك','Follow your orders')}</button>}{account?.role==='DELIVERY' && <button onClick={() => setView('delivery')}>{t('طلبات التوصيل', 'Delivery desk')}</button>}{account?.role==='RESTAURANT' && <button onClick={()=>setView('restaurantOrders')}>{t('طلبات المطعم','Restaurant orders')}</button>}{account?.role==='RESTAURANT' && <button onClick={() => setView('workspace')}>{isAdministrator(account?.role) ? t('إدارة المطاعم', 'Restaurant workspace') : t('إدارة مطاعمي', 'My restaurants')}</button>}{isAdministrator(account?.role) && <button onClick={() => setView('admin')}>{t('الإدارة','Admin')}</button>}</nav>
      <div className="header-actions"><div className="header-location"><Icon name="pin"/><span>{t('القناطر الخيرية','Al Qanater')}</span></div>{user && account && <NotificationBell key={user.uid+account.role+(account.restaurantIds||[]).join(',')} t={t} onOpen={(target,status)=>{setView(target);if(target==='admin')setAdminSection('orders');if(target==='delivery')setDeliveryTab(status==='READY'?'available':'mine');}} />} <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'العربية'}</button>{user ? <button className="profile-trigger" aria-label={t('فتح حسابي', 'Open my account')} onClick={() => setView('profile')}><Avatar key={user.uid} uid={user.uid}/><span>{account?.displayName?.split(' ')[0] || user.displayName?.split(' ')[0] || t('حسابي', 'My account')}<small>{t('حسابي', 'My account')}</small></span></button> : <button onClick={() => { setError(''); setLogin(true); }}>{t('دخول','Sign in')}</button>}<button aria-label={t('فتح السلة','Open basket')} className="primary basket-button" onClick={() => setView('cart')}><Icon name="bag"/><span className="basket-label">{t('السلة','Basket')}</span> <b>{count}</b></button></div>
    </header>
    {isAdministrator(account?.role) && <div className="mobile-admin-context"><span><Icon name="settings" size={17}/>{account?.role==='SUB_ADMIN'?t('مساحة المدير المساعد','Sub Admin workspace'):t('مساحة الإدارة','Admin workspace')}</span><button onClick={()=>{if(view==='admin')setView('browse');else{setAdminSection('overview');setView('admin');}}}>{view==='admin'?t('تصفح كعميل','Customer view'):t('فتح الإدارة','Open dashboard')}</button></div>}
    <main>
      {needsEmailVerification && user && <section className="page">
        <div className="panel form">
          <h2>{t('أكد بريدك الإلكتروني', 'Verify your email')}</h2>
          <p>{t('افتح رابط التأكيد المرسل إلى بريدك لتفعيل حسابك.', 'Open the verification link in your inbox to activate your account.')} <bdi>{user.email}</bdi></p>
          {verificationFeedback && <p role="status">{verificationFeedback}</p>}
          <button className="primary" disabled={busy} onClick={() => void action(() => checkVerification(user))}>{t('تم تأكيد البريد الإلكتروني', 'I verified my email')}</button>
          <button disabled={busy || !!resendUntil} onClick={() => void action(() => sendVerification(user))}>{t('إعادة إرسال الرابط', 'Resend verification link')}</button>
          <button disabled={busy} onClick={() => void action(async () => { await signOut(auth!); setRegister(true); setLogin(true); })}>{t('التسجيل ببريد إلكتروني آخر', 'Register with a different email')}</button>
        </div>
      </section>}
      {['browse', 'restaurant', 'cart'].includes(view) && <OrderingNotice open={orderingOpen} t={t}/>}
      {error && <div className="alert" role="alert">{localizeOrderingMessage(error, t)}<button aria-label={t('إغلاق','Dismiss')} onClick={() => setError('')}>×</button></div>}
      {accountError && <div className="alert" role="alert">{t('تعذر تحميل حسابك.','Could not load your account.')} {accountError} <button onClick={() => void syncAccount()}>{t('إعادة المحاولة','Retry')}</button></div>}
      {view === 'browse' && <HomeBrowse restaurants={restaurants} loading={loading} t={t} money={money} search={search} setSearch={setSearch} category={category} setCategory={setCategory} onOpen={r=>{setSelected(r);setView('restaurant');}} onRetry={()=>void loadRestaurants()}/>}
      {view === 'cart' && <section className="page"><span className="eyebrow">{t('باقي خطوة واحدة','ALMOST AT YOUR DOOR')}</span><h1>{t('سلة طلباتك','Your basket')}</h1>{!cart.length ? <div className="empty"><h2>{t('السلة لسه فاضية','Your basket is empty')}</h2><button className="primary" onClick={() => setView('browse')}>{t('اكتشف المطاعم','Explore restaurants')}</button></div> : <div className="checkout-grid"><div className="panel">{cart.map((line, index) => <div className="cart-line" key={`${line.restaurantId}-${line.menuItemId}`}><div><h3>{line.name}</h3><small>{line.restaurantName}</small><p>{money(line.price * line.quantity)}</p></div><div className="stepper"><button aria-label={t('تقليل الكمية','Decrease quantity')} onClick={() => setCart(cart.flatMap((l, i) => i !== index ? [l] : l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : []))}>−</button><span>{line.quantity}</span><button aria-label={t('زيادة الكمية','Increase quantity')} onClick={() => setCart(cart.map((l, i) => i === index ? { ...l, quantity: l.quantity + 1 } : l))}>+</button></div></div>)}<div className="total-row"><span>{t('المجموع الفرعي','Subtotal')}</span><strong>{money(subtotal)}</strong></div>{deliveryFee === undefined ? <p className="muted">{t('اختر المنطقة لحساب رسوم التوصيل.', 'Select an area to calculate delivery.')}</p> : <><div className="total-row"><span>{t('رسوم التوصيل', 'Delivery fee')}</span><strong>{money(deliveryFee)}</strong></div><div className="total-row"><span>{t('الإجمالي', 'Total')}</span><strong>{money(subtotal + deliveryFee)}</strong></div></>}</div><form className="panel form" onSubmit={checkout} noValidate={!!checkoutAccessMessage}><h2>{t('بيانات التوصيل','Delivery details')}</h2><label>{t('اسم العميل','Customer name')}<input name="customerName" required maxLength={100} autoComplete="name" defaultValue={account?.displayName || user?.displayName || ''} onChange={event => event.currentTarget.setCustomValidity(event.currentTarget.value.trim() ? '' : t('اسم العميل مطلوب','Customer name is required'))}/></label><label>{t('رقم الموبايل','Phone number')}<input name="phone" type="tel" defaultValue={account?.phoneNumber || user?.phoneNumber || ''} required minLength={10} maxLength={20} pattern="[+0-9 ()-]{10,20}" autoComplete="tel"/></label><label>{t('المنطقة','Area')}<select name="area" required value={deliveryArea} disabled={!deliveryAreas.length || deliveryAreasFailed} onChange={event => setDeliveryArea(event.target.value)}><option value="">{deliveryAreasFailed ? t('تعذر تحميل المناطق', 'Could not load areas') : deliveryAreas.length ? t('اختر المنطقة', 'Select your area') : t('جاري تحميل المناطق…', 'Loading areas…')}</option>{deliveryAreas.map(area => <option key={area.name} value={area.name}>{area.name}: {money(area.fee)}</option>)}</select></label>{deliveryAreasFailed && <button type="button" onClick={() => void loadDeliveryAreas()}>{t('أعد المحاولة', 'Retry')}</button>}<label>{t('العنوان بالتفصيل','Full address')}<textarea name="address" required minLength={8} autoComplete="street-address" placeholder={t('الشارع، العمارة، الدور، وعلامة مميزة','Street, building, floor, and a nearby landmark')}/></label><div className="payment">◉ {t('الدفع نقداً عند الاستلام','Cash on delivery')}</div>{checkoutAttempted && checkoutAccessMessage && <div className="alert" role="alert">{checkoutAccessMessage}{!user && <button type="button" onClick={() => { setRegister(false); setLogin(true); }}>{t('تسجيل الدخول', 'Sign in')}</button>}</div>}<button className="primary" disabled={busy || (!checkoutAccessMessage && (!orderingOpen || deliveryFee === undefined || !account))}>{busy ? t('جاري إرسال الطلب…','Placing order…') : t('تأكيد الطلب','Place order')}</button></form></div>}</section>}
      {view === 'restaurant' && !selected && <section className="page"><button onClick={() => { setSelected(null); setView('browse'); }}>{t('العودة للمطاعم', 'Back to restaurants')}</button>{menuError ? <div className="alert" role="alert">{menuError} <button onClick={() => { setMenuError(''); setMenuRequest(value => value + 1); }}>{t('إعادة المحاولة', 'Retry')}</button></div> : <p role="status">{t('جاري تحميل المنيو…', 'Loading menu…')}</p>}</section>}
      {view === 'restaurant' && selected && <RestaurantPage account={account} actorUid={user?.uid} onLogin={() => setLogin(true)} onRated={async () => { setMenuRequest(value => value + 1); await loadRestaurants(); }} restaurant={selected} cart={cart} t={t} money={money} onBack={() => { setSelected(null); setView('browse'); }} onAdd={item => add(selected, item)} onQuantity={(itemId, delta) => setCart(current => current.flatMap(line => line.restaurantId === selected.id && line.menuItemId === itemId ? line.quantity + delta > 0 ? [{ ...line, quantity: line.quantity + delta }] : [] : [line]))}/>}
      {view === 'delivery' && user && canUseDelivery(account?.role) && <Delivery supervisor={isAdministrator(account?.role)} key={user.uid} t={t} money={money}/>}
      {view === 'workspace' && user && canManageRestaurants(account?.role) && <RestaurantWorkspace supervisor={isAdministrator(account?.role)} key={user.uid} t={t} money={money} onChanged={() => void loadRestaurants()}/>}
      {view === 'profile' && user && <Profile key={user.uid} user={user} account={account} t={t} money={money} onSaved={setAccount} onOrders={() => setView('orders')} onBrowse={() => setView('browse')} onOpen={() => setView('orders')} onLogout={() => void action(async () => { await disablePush(false); await signOut(auth!); })}/>}
      {view === 'restaurantOrders' && user && canManageRestaurants(account?.role) && <RestaurantOrders key={user.uid+(account?.restaurantIds||[]).join(',')} t={t} money={money}/>}
      {(view === 'orders' || view === 'track') && user && account && <Orders accountUid={user.uid} key={user.uid} t={t} money={money} onBrowse={() => setView('browse')} onOpen={() => setView('orders')}/>}
      {view === 'admin' && account && isAdministrator(account.role) && <Admin key={user?.uid} t={t} money={money} actorUid={user?.uid} actorRole={account.role} onChange={() => void loadRestaurants()}/>}
    </main>
    {count>0 && view!=='cart' && view!=='restaurant' && <button className="fresh-floating-basket" onClick={()=>setView('cart')}><Icon name="bag"/><strong>{count} {t('أصناف','items')} · {money(subtotal)}</strong><span>{t('عرض السلة','View basket')} <Icon name="arrow" size={19}/></span></button>}
    {isAdministrator(account?.role) ? <nav className="mobile-bottom-nav admin-mobile-nav" aria-label={t('تنقل الإدارة','Administration navigation')}>{([
      ['overview','home',t('الإدارة','Dashboard')],['orders','orders',t('الطلبات','Orders')],['restaurants','bag',t('المطاعم','Restaurants')],['users','user',t('المستخدمون','Users')],['delivery-areas','settings',t('مناطق التوصيل','Areas')],['settings','settings',t('الإعدادات','Settings')]
    ] as const).map(([section,icon,label])=><button key={section} className={view==='admin'&&(adminSection===section||(section==='restaurants'&&['menu','restaurant-form'].includes(adminSection)))?'active':''} aria-current={view==='admin'&&adminSection===section?'page':undefined} onClick={()=>{setAdminSection(section);setView('admin');}}><Icon name={icon}/><span>{label}</span></button>)}</nav> : <><nav className="mobile-bottom-nav" aria-label={t('التنقل السريع','Quick navigation')}><button className={view==='browse'?'active':''} onClick={()=>setView('browse')}><Icon name="home"/><span>{t('الرئيسية','Home')}</span></button><button onClick={()=>{setView('browse');setTimeout(()=>{document.getElementById('mobile-food-search')?.focus();},100);}}><Icon name="search"/><span>{t('بحث','Search')}</span></button><button className={['orders','restaurantOrders','delivery','admin'].includes(view)?'active':''} onClick={()=>{if(!user){setLogin(true);return;}if(isAdministrator(account?.role)){setAdminSection('orders');setView('admin');}else setView(account?.role==='RESTAURANT'?'restaurantOrders':account?.role==='DELIVERY'?'delivery':'orders');}}><Icon name="orders"/><span>{t('الطلبات','Orders')}</span></button><button className={view==='profile'?'active':''} onClick={()=>user?setView('profile'):setLogin(true)}><Icon name="user"/><span>{t('حسابي','Profile')}</span></button></nav></>}
    <footer><div className="brand">{t('كابيندا','Kapinda')} <span>♡</span></div><p>{t('طعم محلي، وناس من عندنا.','Local flavours. Familiar faces.')}</p><small>{t('القناطر الخيرية', 'Al Qanater El Khayria')}</small><p><a className="footer-facebook" href="https://web.facebook.com/profile.php?id=61595233080545" target="_blank" rel="noopener noreferrer" aria-label={t('كابيندا على فيسبوك', 'Kapinda on Facebook')}><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12a12 12 0 1 0-13.875 11.854v-8.385H7.078V12h3.047V9.356c0-3.008 1.792-4.67 4.533-4.67 1.313 0 2.686.234 2.686.234v2.953h-1.513c-1.49 0-1.956.925-1.956 1.874V12h3.328l-.532 3.469h-2.796v8.385A12 12 0 0 0 24 12Z"/></svg></a></p></footer>
    {notice && <div className="toast" role="status">✓ {notice}</div>}
    {login && <div className="overlay" onClick={() => setLogin(false)}><section className="modal login-modal" role="dialog" aria-modal="true" aria-label={t('تسجيل الدخول','Sign in')} onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') setLogin(false); }}><button className="close" aria-label={t('إغلاق','Close')} onClick={() => setLogin(false)}>×</button><span className="eyebrow">{t('أهلاً بيك','WELCOME TO THE NEIGHBOURHOOD')}</span><h2>{register ? t('حساب جديد','Create account') : t('نورت كابيندا','Welcome back')}</h2>{!auth && <p className="alert">{t('تسجيل الدخول غير متاح حاليًا. حاول مرة أخرى بعد قليل.', 'Sign-in is currently unavailable. Please try again shortly.')}</p>}{authFailure && <p className="alert" role="alert">{authErrorMessage(authFailure.error, t)}</p>}<form className="form" onSubmit={authenticate}><label>{t('البريد الإلكتروني','Email')}<input autoFocus name="email" type="email" required autoComplete="email"/></label><label>{t('كلمة المرور','Password')}<span className="password-field"><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} required minLength={6} autoComplete={register ? 'new-password' : 'current-password'}/><button type="button" className="password-toggle" aria-controls="login-password" aria-label={t('إظهار كلمة المرور', 'Show password')} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}</button></span></label><button className="primary" disabled={busy || !auth}>{register ? t('إنشاء حساب','Create account') : t('تسجيل الدخول','Sign in')}</button></form><button className="google full" disabled={busy || !auth} onClick={() => void action(googleSignIn, true)}>{t('المتابعة باستخدام Google','Continue with Google')}</button><button className="text-button full" onClick={() => { setRegister(!register); setError(''); }}>{register ? t('عندك حساب؟ سجل دخول','Have an account? Sign in') : t('جديد هنا؟ أنشئ حساب','New here? Create an account')}</button></section></div>}
  </>;
}
export function message(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong / حدث خطأ'; }
