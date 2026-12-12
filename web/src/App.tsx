import CheckoutDiscount, { type AppliedDiscount } from './CheckoutDiscount';
import RestaurantReviews from './RestaurantReviews';
import PhoneLogin from './PhoneLogin';
import { asciiDigits } from './phoneLoginUtils';
import { configuredProduct, configurationKey } from './productOptions';
import { orderingIsOpen, orderingNoticeAr, orderingNoticeEn, localizeOrderingMessage } from './orderingHours';
import { authErrorMessage } from './authErrors';
import HomeBrowse from './HomeBrowse';
import SavedLocations, { useSavedLocations, type LocationChoice } from './SavedLocations';
import Icon from './Icon';
import RestaurantOrders from './RestaurantOrders';
import NotificationBell from './NotificationBell';
import PushPrompt from './PushPrompt';
import { pushPreference } from './pushPreference';
import { disablePush, enablePush, pushEnabled, pushSupported } from './push';
import useHistoryState from './useHistoryState';
import useAutoRefresh from './useAutoRefresh';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { deleteUser, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut, type User } from 'firebase/auth';
import { api, auth } from './api';
import { type Account, type Line, type Order, type Restaurant, type RestaurantSummary, type ProductSelection } from './types';
import Admin from './Admin';
import Avatar from './Avatar';
import BrandMark from './BrandMark';

import { isAdministrator, canUseDelivery, canManageRestaurants } from './permissions';
import Profile from './Profile';
import Orders from './Orders';
import RestaurantPage from './RestaurantPage';
import Delivery from './Delivery';
import RestaurantWorkspace from './RestaurantWorkspace';
import { diagnostic, errorCode } from './diagnostics';

const checkoutFields = ['customerName', 'phone', 'pin'] as const;
type CheckoutField = typeof checkoutFields[number];
type CheckoutErrors = Partial<Record<CheckoutField, [string, string]>>;

export default function App() {
  const [adminSection, setAdminSection] = useHistoryState<string>('admin', 'overview');
  const [, setDeliveryTab] = useHistoryState<string>('deliveries', 'available');
  const [lang, setLang] = useState<'ar' | 'en'>(() => { try { return localStorage.getItem('kapinda:language') === 'en' ? 'en' : 'ar' } catch { return 'ar' } });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return localStorage.getItem('kapinda:theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('kapinda:theme', theme);
      localStorage.setItem('kapinda:language', lang)
    } catch { }
  }, [theme, lang]);
  const t = (ar: string, en: string) => lang === 'ar' ? ar : en;
  const money = (n: number) => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format(n);
  const [locationChoice, setLocationChoice] = useState<{ uid?: string; location: LocationChoice }>();
  const [locationOpen, setLocationOpen] = useState<'choose' | 'manage' | null>(null);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [restaurantOffers, setRestaurantOffers] = useHistoryState<string>('restaurantOffers', '');
  const [restaurantId, setRestaurantId] = useHistoryState<string>('restaurant', '');
  const [restaurantCache, setRestaurantCache] = useState<Record<string, Restaurant>>({});
  const cachedRestaurant = restaurantCache[restaurantId];
  const selected = cachedRestaurant ? {
    ...cachedRestaurant,
    name: t(cachedRestaurant.details?.nameAr ?? '', cachedRestaurant.details?.nameEn ?? '') || cachedRestaurant.name,
  } : null;
  const [menuError, setMenuError] = useState('');
  const [menuRequest, setMenuRequest] = useState(0);
  const setSelected = (restaurant: { id: string } | null) => setRestaurantId(restaurant?.id || '');
  const [cart, setCart] = useState<Line[]>([]);
  const [view, setView] = useHistoryState<'browse' | 'reviews' | 'cart' | 'track' | 'admin' | 'profile' | 'orders' | 'restaurant' | 'delivery' | 'workspace' | 'restaurantOrders' | 'notifications'>('page', 'browse');
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  useEffect(() => {
    if (!['restaurant', 'reviews'].includes(view) || !restaurantId) return;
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
  }, ['restaurant', 'reviews'].includes(view) && !!restaurantId);


  const [login, setLogin] = useState(false);
  const [authFailure, setAuthFailure] = useState<{ error: unknown } | null>(null);
  useEffect(() => { setAuthFailure(null); }, [login]);
  const [user, setUser] = useState<User | null>(null);
  const [checkoutAttempted, setCheckoutAttempted] = useState(false);
  const [checkoutSubmitError, setCheckoutSubmitError] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const checkoutFeedback = useRef<HTMLDivElement>(null);
  const [checkoutErrors, setCheckoutErrors] = useState<CheckoutErrors>({});
  const checkoutAccessMessage = !user
    ? t('سجل الدخول لإتمام طلبك.', 'Sign in to complete your order.')
    : '';
  const [account, setAccount] = useState<Account | null>(null);
  const isCourier = account?.role === 'DELIVERY';
  const isRestaurant = account?.role === 'RESTAURANT';
  const canShop = !isCourier && !isRestaurant;
  const ordersView = isRestaurant ? 'restaurantOrders' : isCourier ? 'delivery' : 'orders';
  const ordersLabel = isRestaurant ? t('طلبات المطعم', 'Restaurant orders')
    : isCourier ? t('طلبات التوصيل', 'Delivery orders') : t('طلباتي', 'My orders');
  const courierProfileComplete = !!account?.displayName?.trim() && (account?.phoneNumber?.replace(/\D/g, '').length ?? 0) >= 10;
  const [courierProfileOrder, setCourierProfileOrder] = useState('');

  useEffect(() => {
    if (!canShop && (view === 'cart' || view === 'orders' || view === 'track')) {
      setView(view === 'cart' ? 'browse' : ordersView);
    }
  }, [canShop, ordersView, view]);
  const uid = user?.uid;
  const savedLocations = useSavedLocations(account?.status === 'ACTIVE' && account.uid === uid ? uid : undefined);
  const deliveryLocation = (locationChoice && locationChoice.uid === uid
    ? (locationChoice.location.id
      ? savedLocations.locations.find(location => location.id === locationChoice.location.id)
      : locationChoice.location)
    : undefined) ?? savedLocations.locations.find(location => location.isDefault) ?? null;

  useEffect(() => {
    setLocationOpen(null);
    setLocationChoice(choice => choice && !choice.uid && uid ? { ...choice, uid } : undefined);
  }, [uid]);
  useEffect(() => {
    if (view !== 'notifications' || !account) return;
    if (isAdministrator(account.role)) setAdminSection('orders');
    setView(isAdministrator(account.role) ? 'admin' : account.role === 'RESTAURANT' ? 'restaurantOrders' : account.role === 'DELIVERY' ? 'delivery' : 'orders');
  }, [view, account]);
  useEffect(() => {
    if (!user || !account) return;
    const uid = user.uid;
    const refresh = async () => {
      try {
        if (await pushSupported() && (pushEnabled(uid) || (pushPreference(uid) === 'enabled' && Notification.permission === 'granted'))) await enablePush(uid, false);
      } catch { /* The notification panel offers a retry. */ }
    };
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
      if (event.key === 'Escape') {
        setLogin(false);
        setSelected(null);
      }
      if (event.key !== 'Tab') return;
      const items = focusable(), first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener('keydown', handleKey);
      previous?.focus();
    };
  }, [login]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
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
  const googleSigningIn = useRef(false);
  async function syncAccount(initial = false, loadedAccount?: Account) {
    if (googleSigningIn.current) return;
    setAccountError('');
    diagnostic('account.sync.started');
    const current = auth?.currentUser;
    if (!current) return;

    try {
      const token = await current.getIdTokenResult();
      if (current !== auth?.currentUser) return;
      if (token.signInProvider !== 'google.com' &&
        !(token.signInProvider === 'custom' && (token.claims.login_method === 'phone' || token.claims.login_method === 'whatsapp') &&
          typeof token.claims.verified_phone === 'string' && current.uid.startsWith('whatsapp_'))) {
        setAccount(null);
        await signOut(auth!);
        setLogin(true);
        return;
      }
    } catch (e) {
      if (current === auth?.currentUser) setAccountError(message(e));
      return;
    }
    try {
      const result = loadedAccount ?? await api<Account>('/account/me', {}, true);
      if (!googleSigningIn.current && current === auth?.currentUser) {
        if (result.status === 'REMOVED') {
          await signOut(auth!);
          setNotice(t('تم حذف حسابك من كابيندا.', 'Your Kapinda account has been removed.'));
          return;
        }
        setAccount(result);
        setView(current => initial && isAdministrator(result.role) && current === 'browse' ? 'admin' : current === 'admin' && !isAdministrator(result.role) || (current === 'workspace' || current === 'restaurantOrders') && !canManageRestaurants(result.role) || current === 'delivery' && !canUseDelivery(result.role) ? 'browse' : current);
        diagnostic('account.sync.succeeded');
      }
    }
    catch (e) {
      if (!googleSigningIn.current && current === auth?.currentUser) {
        setAccountError(message(e));
        diagnostic('account.sync.failed', { code: errorCode(e) });
      }
    }
  }
  useEffect(() => {
    if (!auth) return;
    let hadUser = false;
    return onAuthStateChanged(auth, next => {
      diagnostic(next ? 'auth.state.signed-in' : 'auth.state.signed-out');
      setUser(next); setAccount(null); setAccountError(''); setCourierProfileOrder('');
      if (next) {
        hadUser = true;
        setLogin(false);
        void syncAccount(true);
      }
      else {
        if (hadUser) {
          setView('browse');
          setSelected(null);
        }
        hadUser = false;
        setCart([]);
      }
    }, e => {
      diagnostic('auth.state.failed', { code: errorCode(e) });
      setAccountError(message(e));
    });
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
    try { await task(); } catch (e) {
      diagnostic('ui.action.failed', { code: errorCode(e) });
      if (authentication) setAuthFailure({ error: e }); else setError(message(e));
    } finally { setBusy(false); }
  }
  async function googleSignIn() {
    if (googleSigningIn.current) return;
    if (!auth) throw new Error('Firebase is not configured');
    googleSigningIn.current = true;
    diagnostic('auth.google.started');
    let removedUser: User | undefined;
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      if (auth.currentUser !== result.user) throw new Error('Google sign-in changed');
      const existing = await api<Account>('/account/me', {}, true);
      if (existing.status === 'REMOVED') {
        removedUser = result.user;
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (!credential || auth.currentUser !== removedUser) throw new Error('Google sign-in could not be renewed');
        // A fresh Firebase UID keeps previous orders tied to the removed account.
        await deleteUser(removedUser);
        await signInWithCredential(auth, credential);
      }
      googleSigningIn.current = false;
      await syncAccount(true, existing.status === 'REMOVED' ? undefined : existing);
      diagnostic('auth.google.succeeded');
    } catch (e) {
      if (removedUser && auth.currentUser === removedUser) await signOut(auth);
      if (!auth.currentUser) setLogin(true);
      diagnostic('auth.google.failed', { code: errorCode(e) });
      throw e;
    } finally {
      googleSigningIn.current = false;
    }
  }
  function add(restaurant: Restaurant, item: Restaurant['menu'][number], selections: ProductSelection[] = []) {
    if (!canShop) return;
    const configured = configuredProduct(item, selections);
    const key = configurationKey(restaurant.id, item.id, selections);
    setCart(current => {
      const found = current.find(line => (line.key || configurationKey(line.restaurantId, line.menuItemId, line.selections)) === key);
      return found ? current.map(line => line === found ? { ...line, price: configured.price, quantity: line.quantity + 1 } : line) : [...current, { restaurantId: restaurant.id, restaurantName: restaurant.name, menuItemId: item.id, name: item.name, key, selections, optionLabels: configured.labels, price: configured.price, quantity: 1 }];
    });
    setNotice(t('تمت الإضافة إلى السلة', 'Added to your basket'));
  }
  const [contactDraft, setContactDraft] = useState<Partial<Record<'customerName' | 'phone', string>>>({});
  useEffect(() => { setContactDraft({}); }, [user?.uid, view]);

  const restaurantIdsKey = JSON.stringify([...new Set(cart.map(line => line.restaurantId))]);
  const latitude = deliveryLocation?.lat;
  const longitude = deliveryLocation?.lng;
  const quoteKey = JSON.stringify([user?.uid, restaurantIdsKey, latitude, longitude]);
  const [quote, setQuote] = useState<{ key: string; fee?: number; kilometers?: number; provider?: string; error?: string }>();
  const [quoteAttempt, refreshQuote] = useState(0);
  const discountScope = JSON.stringify([user?.uid, restaurantIdsKey]);
  const [discountSelection, setDiscountSelection] = useState<{ scope: string; value: AppliedDiscount }>();
  const appliedDiscount = discountSelection?.scope === discountScope ? discountSelection.value : undefined;
  const deliveryFee = quote?.key === quoteKey ? quote.fee : undefined;
  const quoteError = quote?.key === quoteKey ? quote.error : undefined;
  const outsideDeliveryRange = quoteError?.startsWith("We don't deliver to this location yet.");
  function recoverDeliveryQuote() {
    if (outsideDeliveryRange) setLocationOpen('choose');
    else refreshQuote(value => value + 1);
  }
  const deliveryRecoveryLabel = outsideDeliveryRange ? t('تغيير موقع التوصيل', 'Change delivery location') : t('إعادة المحاولة', 'Retry');
  useEffect(() => {
    if (!canShop || view !== 'cart' || !user || account?.status !== 'ACTIVE' || !cart.length || latitude === undefined || longitude === undefined) return;
    let current = true;
    setQuote(undefined);
    api<{ fee: number; kilometers: number; provider?: string }>('/orders/delivery-quote', {
      method: 'POST',
      body: JSON.stringify({ restaurantIds: JSON.parse(restaurantIdsKey), destination: { latitude, longitude } })
    }, true).then(
      result => { if (current) setQuote({ key: quoteKey, fee: result.fee, kilometers: result.kilometers, provider: result.provider }); },
      error => { if (current) setQuote({ key: quoteKey, error: message(error) }); }
    );
    return () => { current = false; };
  }, [canShop, view, user?.uid, account?.status, restaurantIdsKey, latitude, longitude, quoteKey, quoteAttempt]);

  function clearCheckoutError(field: CheckoutField) {
    setCheckoutErrors(errors => ({ ...errors, [field]: undefined }));
  }

  function fieldError(field: CheckoutField) {
    const error = checkoutErrors[field];
    return error && <small className="checkout-error" id={"checkout-" + field + "-error"} role="alert">{t(...error)}</small>;
  }

  const requiredMark = <span className="checkout-required" aria-hidden="true"> *</span>;
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discountAmount = Math.min(subtotal, appliedDiscount?.amount ?? 0);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canShop || submitting.current || !cart.length) return;
    setCheckoutAttempted(true);
    setCheckoutSubmitError('');
    const data = new FormData(event.currentTarget);
    const customerName = String(data.get('customerName') || '').trim();
    const customerPhone = asciiDigits(String(data.get('phone') || '').trim());
    const customerAddress = String(data.get('address') || '').trim();
    const errors: CheckoutErrors = {};
    if (!customerName) errors.customerName = ['أدخل اسم العميل.', 'Enter your name.'];
    else if (customerName.length > 100) errors.customerName = ['اسم العميل يجب ألا يتجاوز ١٠٠ حرف.', 'Enter a name of at most 100 characters.'];
    if (!customerPhone) errors.phone = ['أدخل رقم الموبايل.', 'Enter your phone number.'];
    else if (!/^[+0-9 ()-]{10,20}$/.test(customerPhone) || customerPhone.replace(/\D/g, '').length < 10) {
      errors.phone = ['أدخل رقم موبايل صحيح.', 'Enter a valid phone number.'];
    }
    if (!deliveryLocation) errors.pin = ['حدد موقع التوصيل على الخريطة.', 'Choose your delivery location on the map.'];
    setCheckoutErrors(errors);
    const firstInvalid = checkoutFields.find(field => errors[field]);
    if (firstInvalid) {
      requestAnimationFrame(() => {
        const input = document.getElementById("checkout-" + firstInvalid);
        input?.focus({ preventScroll: true });
        input?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    function showCheckoutFeedback() {
      requestAnimationFrame(() => checkoutFeedback.current?.scrollIntoView({ block: 'nearest' }));
    }

    if (checkoutAccessMessage || !deliveryLocation) {
      showCheckoutFeedback();
      return;
    }
    if (!account || account.status !== 'ACTIVE') {
      setCheckoutSubmitError(t('بيانات الحساب غير جاهزة. حاول مرة أخرى.', 'Your account details are unavailable. Try again.'));
      showCheckoutFeedback();
      return;
    }
    if (!orderingIsOpen()) {
      setCheckoutSubmitError(t(orderingNoticeAr, orderingNoticeEn));
      showCheckoutFeedback();
      return;
    }
    if (deliveryFee === undefined) {
      showCheckoutFeedback();
      return;
    }

    const notes = String(data.get('notes') || '').trim();
    submitting.current = true;
    setPlacingOrder(true);
    try {
      await api<Order>('/orders', {
        method: 'POST', body: JSON.stringify({
          customerName, customerPhone, customerAddress, notes, expectedDeliveryFee: deliveryFee,
          discountCode: discountAmount > 0 ? appliedDiscount?.code : undefined, expectedDiscount: discountAmount,
          destination: { latitude: deliveryLocation.lat, longitude: deliveryLocation.lng },
          items: cart.map(({ restaurantId, menuItemId, quantity, selections, price }) => ({
            restaurantId, menuItemId, quantity, selections, expectedPrice: price
          }))
        })
      }, true);
      setCheckoutAttempted(false);
      setDiscountSelection(undefined); setCart([]); setView('orders'); setNotice(t('تم تأكيد طلبك بنجاح', 'Your order is confirmed'));
    } catch (error) {
      const failure = message(error);
      if (failure.startsWith('The delivery fee has changed.')) {
        setQuote(undefined);
        refreshQuote(value => value + 1);
      }
      setCheckoutSubmitError(failure);
      showCheckoutFeedback();
    } finally {
      submitting.current = false;
      setPlacingOrder(false);
    }
  }
  return <>
    {user && account?.status === 'ACTIVE' && !login && <PushPrompt key={user.uid} uid={user.uid} t={t} />}
    <div className="topline">{t('من مطاعم مدينتك، لحد باب بيتك', 'From your local favourites, straight to your door')} <span>{t('القناطر الخيرية', 'Al Qanater El Khayria')}</span></div>
    <header className="header"><button className="brand" onClick={() => {
      setView('browse');
      setSelected(null);
    }}><BrandMark /><span>{t('كابيندا', 'Kapinda')}<small>{t('طازة ومحلي', 'FRESH & LOCAL')}</small></span></button>
      {isAdministrator(account?.role) && <nav className="staff-navigation" aria-label={t('القائمة الرئيسية', 'Main navigation')}>
        <button onClick={() => setView('admin')}>{t('الإدارة', 'Admin')}</button>
      </nav>}
      {canShop && view === 'browse' && <button className="header-location home-delivery-location" onClick={() => setLocationOpen('choose')}><span className="location-icon"><Icon name="pin" size={24} /></span><span><small>{t("التوصيل إلى", "Deliver to")}</small><strong>{deliveryLocation?.label || t("اختر مكان التوصيل", "Choose delivery location")}</strong></span><Icon name="chevron" size={18} /></button>}<div className="header-actions"><button
        className="header-home-link"
        aria-label={t("الرئيسية", "Home")}
        title={t("الرئيسية", "Home")}
        onClick={() => {
          setView("browse");
          setSelected(null);
        }}
      ><Icon name="home" size={23} /></button><button
        className={canShop ? 'header-orders-link' : 'header-orders-link courier-header-action'}
        aria-label={ordersLabel}
        aria-current={view === ordersView ? 'page' : undefined}
        title={ordersLabel}
        onClick={() => user ? setView(ordersView) : setLogin(true)}
      ><Icon name="orders" /></button>{isRestaurant && <button
        className="header-restaurants-link courier-header-action"
        aria-label={t('مطاعمي', 'My restaurants')}
        title={t('مطاعمي', 'My restaurants')}
        aria-current={view === 'workspace' ? 'page' : undefined}
        onClick={() => setView('workspace')}
      ><Icon name="food" /></button>}<button
        className="theme-toggle"
        aria-label={t('تغيير المظهر الفاتح والداكن', 'Toggle light and dark theme')}
        aria-pressed={theme === 'dark'}
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      ><Icon name={theme === 'light' ? 'moon' : 'sun'} size={23} /></button>{!user && <button className="header-guest-notifications" aria-label={t('الإشعارات', 'Notifications')} onClick={() => setLogin(true)}><Icon name="bell" /></button>}{user && account && <NotificationBell
        key={user.uid + account.role + (account.restaurantIds || []).join(',')}
        t={t}
        openOnArrival={view === 'notifications'}
        onOpen={(target, status) => {
          setView(target);
          if (target === 'admin') setAdminSection('orders');
          if (target === 'delivery') setDeliveryTab(status === 'READY' ? 'available' : 'mine');
        }}
      />} <button
        onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        className="language-toggle"
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        title={lang === 'ar' ? 'English' : 'العربية'}
      >{lang === 'ar' ? 'EN' : 'AR'}</button>{user ? <button className={canShop ? "profile-trigger" : "profile-trigger courier-header-action"} aria-label={t('فتح حسابي', 'Open my account')} onClick={() => setView('profile')}><Avatar key={user.uid} uid={user.uid} /><span>{account?.displayName?.split(' ')[0] || user.displayName?.split(' ')[0] || t('حسابي', 'My account')}<small>{t('حسابي', 'My account')}</small></span></button> : <button
        className="header-sign-in"
        aria-label={t("دخول", "Sign in")}
        title={t("دخول", "Sign in")}
        onClick={() => {
          setError('');
          setLogin(true);
        }}
      ><Icon name="user" size={22} /><span>{t("دخول", "Sign in")}</span></button>}{canShop && <button aria-label={t('فتح السلة', 'Open basket')} className="primary basket-button" onClick={() => setView('cart')}><Icon name="bag" /><span className="basket-label">{t('السلة', 'Basket')}</span> <b>{count}</b></button>}</div>
    </header>
    {isAdministrator(account?.role) && <div className="mobile-admin-context"><span><Icon name="settings" size={17} />{account?.role === 'SUB_ADMIN' ? t('مساحة المدير المساعد', 'Sub Admin workspace') : t('مساحة الإدارة', 'Admin workspace')}</span><button onClick={() => {
if (view === 'admin') setView('browse'); else {
        setAdminSection('overview');
        setView('admin');
      }
}}>{view === 'admin' ? t('تصفح كعميل', 'Customer view') : t('فتح الإدارة', 'Open dashboard')}</button></div>}
    <main>
      {error && <div className="alert" role="alert">{localizeOrderingMessage(error, t)}<button aria-label={t('إغلاق', 'Dismiss')} onClick={() => setError('')}>×</button></div>}
      {accountError && <div className="alert" role="alert">{t('تعذر تحميل حسابك.', 'Could not load your account.')} {accountError} <button onClick={() => void syncAccount()}>{t('إعادة المحاولة', 'Retry')}</button></div>}
      {locationOpen && <SavedLocations
        key={uid ?? 'guest'}
        t={t}
        selected={deliveryLocation}
        accountLocations={savedLocations}
        canSave={!!uid && account?.uid === uid && account.status === 'ACTIVE'}
        manage={locationOpen === 'manage'}
        onClose={() => setLocationOpen(null)}
        onChoose={location => {
          setLocationChoice({ uid, location });
          clearCheckoutError('pin');
          setCheckoutSubmitError('');
        }}
      />}
      {view === 'browse' && <HomeBrowse
        actorUid={account ? user?.uid : undefined}
        restaurants={restaurants.map(restaurant => ({
          ...restaurant,
          name: t(restaurant.nameAr ?? '', restaurant.nameEn ?? '') || restaurant.name,
          description: t(restaurant.descriptionAr ?? restaurant.description ?? '', restaurant.descriptionEn ?? restaurant.description ?? ''),
        }))}
        loading={loading}
        t={t}
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        onOpen={(r, offers) => {
          setSelected(r);
          setRestaurantOffers(offers ? "1" : "");
          setView('restaurant');
        }}
        onRetry={() => void loadRestaurants()}
      />}
      {canShop && view === 'cart' && <section className="page">
        <div className="checkout-heading">
          <h1>{t('سلة طلباتك', 'Your basket')}</h1>
          {cart.length > 0 && <button
            type="button"
            className="checkout-clear"
            disabled={placingOrder}
            aria-label={t('تفريغ السلة', 'Clear basket')}
            title={t('تفريغ السلة', 'Clear basket')}
            onClick={() => {
              if (!window.confirm(t('تحب تفرّغ السلة؟', 'Remove all items from your basket?'))) return;
              setCart([]);
              setCheckoutAttempted(false);
              setCheckoutErrors({});
              setCheckoutSubmitError('');
              setContactDraft({});
            }}
          ><Icon name="trash" /></button>}
        </div>
        {!cart.length ? <div className="empty">
          <h2>{t('السلة لسه فاضية', 'Your basket is empty')}</h2>
          <button className="primary" onClick={() => setView('browse')}>{t('اكتشف المطاعم', 'Explore restaurants')}</button>
        </div> : <div className="checkout-grid">
          <div className="panel">
            {cart.map((line, index) => <div className="cart-line" key={line.key || `${line.restaurantId}-${line.menuItemId}`}>
              <div>
                <h3>{line.name}</h3>
                <small>{line.restaurantName}</small>
                {line.optionLabels?.map((label, i) => <small className="cart-option-label" key={i}>{t(label.ar, label.en)}</small>)}
                <p>{money(line.price * line.quantity)}</p>
              </div>
              <div className="stepper">
                <button
                  aria-label={t('تقليل الكمية', 'Decrease quantity')}
                  onClick={() => setCart(cart.flatMap((l, i) => i !== index ? [l] : l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : []))}
                >−</button>
                <span>{line.quantity}</span>
                <button
                  aria-label={t('زيادة الكمية', 'Increase quantity')}
                  onClick={() => setCart(cart.map((l, i) => i === index ? { ...l, quantity: l.quantity + 1 } : l))}
                >+</button>
              </div>
            </div>)}
            <h2 className="checkout-summary-title">{t('ملخص الطلب', 'Order summary')}</h2>
            <div className="total-row"><span>{t('المجموع الفرعي', 'Subtotal')}</span><strong>{money(subtotal)}</strong></div>
            {deliveryFee === undefined ? <div className="muted" role="status">
              <p>{!deliveryLocation ? t('حدد موقع التوصيل لحساب الرسوم.', 'Choose your delivery pin to calculate the fee.')
                : !user ? t('سجل الدخول لعرض رسوم التوصيل.', 'Sign in to see the delivery fee.')
                  : account?.status !== 'ACTIVE' ? t('رسوم التوصيل متاحة بعد تحميل حسابك.', 'Delivery fees are available once your account loads.')
                    : quoteError ? localizeOrderingMessage(quoteError, t) : t('جاري حساب رسوم التوصيل…', 'Calculating delivery fee…')}</p>
              {quoteError && <button type="button" onClick={recoverDeliveryQuote}>{deliveryRecoveryLabel}</button>}
            </div> : <div className="checkout-delivery-highlight">
              {quote?.kilometers !== undefined && <div>
                <Icon name="pin" />
                <span>{t('مسافة التوصيل', 'Delivery distance')}
                  <strong>{new Intl.NumberFormat(t('ar-EG', 'en-EG'), {
                    style: 'unit', unit: 'kilometer', unitDisplay: 'short', maximumFractionDigits: 1,
                  }).format(quote.kilometers)}</strong>
                </span>
              </div>}
              <div><Icon name="truck" /><span>{t('رسوم التوصيل', 'Delivery fee')}<strong>{money(deliveryFee)}</strong></span></div>
            </div>}
            <CheckoutDiscount key={discountScope} t={t} enabled={!!user && account?.status === 'ACTIVE'}
              storeIds={JSON.parse(restaurantIdsKey)} applied={appliedDiscount}
              onApply={value => setDiscountSelection(value ? { scope: discountScope, value } : undefined)} />
            {discountAmount > 0 && <div className="total-row"><span>{t('الخصم', 'Discount')}</span><strong>−{money(discountAmount)}</strong></div>}
            {deliveryFee !== undefined && <div className="total-row checkout-grand-total">
              <span>{t('الإجمالي', 'Total')}</span><strong>{money(subtotal + deliveryFee - discountAmount)}</strong>
            </div>}
          </div>
          <form className="panel form" onSubmit={checkout} noValidate>
            <h2>{t('بيانات التوصيل', 'Delivery details')}</h2>
            <label><span>{t('اسم العميل', 'Customer name')}{requiredMark}</span>
              <input
                id="checkout-customerName"
                name="customerName"
                required
                maxLength={100}
                autoComplete="name"
                aria-invalid={!!checkoutErrors.customerName}
                aria-describedby={checkoutErrors.customerName ? 'checkout-customerName-error' : undefined}
                value={contactDraft.customerName ?? (account?.displayName || user?.displayName || '')}
                onChange={event => {
                  const customerName = event.currentTarget.value;
                  setContactDraft(draft => ({ ...draft, customerName }));
                  clearCheckoutError('customerName');
                }}
              />
              {fieldError('customerName')}
            </label>
            <label><span>{t('رقم الموبايل', 'Phone number')}{requiredMark}</span>
              <input
                id="checkout-phone"
                name="phone"
                type="tel"
                required
                maxLength={20}
                autoComplete="tel"
                aria-invalid={!!checkoutErrors.phone}
                aria-describedby={checkoutErrors.phone ? 'checkout-phone-error' : undefined}
                value={contactDraft.phone ?? (account?.phoneNumber || user?.phoneNumber || '')}
                onChange={event => {
                  const phone = event.currentTarget.value;
                  setContactDraft(draft => ({ ...draft, phone }));
                  clearCheckoutError('phone');
                }}
              />
              {fieldError('phone')}
            </label>
            <div className="checkout-location">
              <span id="checkout-pin-label">{t('موقع التوصيل على الخريطة', 'Delivery location on the map')}{requiredMark}</span>
              <button
                id="checkout-pin"
                type="button"
                className="checkout-location-button"
                aria-invalid={!!checkoutErrors.pin}
                aria-labelledby="checkout-pin-label checkout-pin-action"
                aria-describedby={checkoutErrors.pin ? 'checkout-pin-error' : deliveryLocation ? 'checkout-pin-value' : undefined}
                onClick={() => setLocationOpen('choose')}
              >
                <span className="checkout-location-icon"><Icon name="pin" size={20} /></span>
                <bdi id="checkout-pin-value">{deliveryLocation?.label || t('لم يتم تحديد الموقع', 'No location selected')}</bdi>
                <span id="checkout-pin-action" className="checkout-location-action">
                  {deliveryLocation ? t('تغيير', 'Change') : t('اختيار', 'Choose')}
                </span>
              </button>
              {fieldError('pin')}
            </div>
            <label>{t('العنوان بالتفصيل (اختياري)', 'Full address (optional)')}
              <textarea
                key={JSON.stringify([deliveryLocation?.id, deliveryLocation?.lat, deliveryLocation?.lng, deliveryLocation?.address])}
                name="address"
                defaultValue={deliveryLocation?.address || ''}
                maxLength={255}
                autoComplete="street-address"
                placeholder={t('الشارع، العمارة، الدور، وعلامة مميزة', 'Street, building, floor, and a nearby landmark')}
              />
            </label>
            <label>{t('ملاحظات الطلب (اختياري)', 'Order notes (optional)')}
              <textarea
                name="notes"
                maxLength={850}
                placeholder={t('مثال: الاتصال عند الوصول أو تعليمات تجهيز الطلب', 'For example: call on arrival or preparation instructions')}
              />
            </label>
            <div className="payment">◉ {t('الدفع نقداً عند الاستلام', 'Cash on delivery')}</div>
            <div ref={checkoutFeedback} className="checkout-feedback">
              {checkoutAttempted && checkoutAccessMessage && <div className="alert" role="alert">
                <p>{checkoutAccessMessage}</p>
                <button type="button" onClick={() => setLogin(true)}>{t('تسجيل الدخول', 'Sign in')}</button>
              </div>}
              {checkoutAttempted && checkoutSubmitError && <div className="alert" role="alert">
                {localizeOrderingMessage(checkoutSubmitError, t)}
              </div>}
              {checkoutAttempted && !checkoutSubmitError && user && account?.status === 'ACTIVE' && deliveryLocation && deliveryFee === undefined &&
                (quoteError ? <div className="alert" role="alert">
                  <p>{localizeOrderingMessage(quoteError, t)}</p>
                  <button type="button" onClick={recoverDeliveryQuote}>{deliveryRecoveryLabel}</button>
                </div> : <p className="muted" role="status">{t('جاري حساب التوصيل. يمكنك تأكيد الطلب بمجرد ظهور الإجمالي.', 'Calculating delivery. You can place the order once the total appears.')}</p>)}
            </div>
            <button className="primary" type="submit" disabled={placingOrder}>{placingOrder ? t('جاري إرسال الطلب…', 'Placing order…') : t('تأكيد الطلب', 'Place order')}</button>
          </form>
        </div>}
      </section>}
      {['restaurant', 'reviews'].includes(view) && !selected && <section className="page"><button onClick={() => {
        setSelected(null);
        setView('browse');
      }}>{t('العودة للمطاعم', 'Back to restaurants')}</button>{menuError ? <div className="alert" role="alert">{menuError} <button onClick={() => {
        setMenuError('');
        setMenuRequest(value => value + 1);
      }}>{t('إعادة المحاولة', 'Retry')}</button></div> : <p role="status">{t('جاري تحميل المنيو…', 'Loading menu…')}</p>}</section>}
      {view === 'restaurant' && selected && <RestaurantPage
        openOffers={restaurantOffers === "1"}
        key={selected.id}
        onReviews={() => setView('reviews')}
        account={account}
        actorUid={account ? user?.uid : undefined}
        onLogin={() => setLogin(true)}
        onRated={async () => {
          setMenuRequest(value => value + 1);
          await loadRestaurants();
        }}
        restaurant={selected}
        cart={canShop ? cart : []}
        t={t}
        money={money}
        onBack={() => {
          setSelected(null);
          setView('browse');
        }}
        onAdd={canShop ? (item, selections) => add(selected, item, selections) : undefined}
        onQuantity={(lineKey, delta) => setCart(current => current.flatMap(line => (line.key || configurationKey(line.restaurantId, line.menuItemId, line.selections)) === lineKey ? line.quantity + delta > 0 ? [{ ...line, quantity: line.quantity + delta }] : [] : [line]))}
      />}
      {view === 'reviews' && selected && <RestaurantReviews
        restaurant={selected}
        account={account}
        actorUid={user?.uid}
        t={t}
        onBack={() => setView('restaurant')}
        onLogin={() => setLogin(true)}
        onRated={async () => {
          setMenuRequest(value => value + 1);
          await loadRestaurants()
        }}
      />}
      {view === 'delivery' && user && canUseDelivery(account?.role) && <Delivery supervisor={isAdministrator(account?.role)} key={user.uid} t={t} money={money}
        profileComplete={courierProfileComplete}
        initialOrderId={courierProfileOrder}
        onOrderOpened={() => setCourierProfileOrder('')}
        onCompleteProfile={id => { setCourierProfileOrder(id); setView('profile'); }}
      />}
      {view === 'workspace' && user && canManageRestaurants(account?.role) && <RestaurantWorkspace
        supervisor={isAdministrator(account?.role)}
        key={user.uid + (account?.restaurantIds || []).join(',')}
        t={t}
        money={money}
        onChanged={() => void loadRestaurants()}
      />}
      {view === 'profile' && user && <Profile
        key={user.uid}
        user={user}
        account={account}
        t={t}
        editOnOpen={isCourier && !!courierProfileOrder}
        onSaved={next => {
          setAccount(next);
          if (isCourier && courierProfileOrder) setView('delivery');
        }}
        onOrders={() => setView(ordersView)}
        ordersLabel={ordersLabel}
        savedLocationCount={savedLocations.loading || savedLocations.error ? undefined : savedLocations.locations.length}
        onLocations={() => setLocationOpen('manage')}
        onRemoved={() => setNotice(t('تم حذف حسابك من كابيندا.', 'Your Kapinda account has been removed.'))}
        onLogout={() => void action(async () => {
          await disablePush(false);
          await signOut(auth!);
        })}
      />}
      {view === 'restaurantOrders' && user && canManageRestaurants(account?.role) && <RestaurantOrders key={user.uid + (account?.restaurantIds || []).join(',')} t={t} money={money} />}
      {canShop && (view === 'orders' || view === 'track') && user && account && <Orders
        accountUid={user.uid}
        key={user.uid}
        t={t}
        money={money}
        onBrowse={() => setView('browse')}
        onBack={() => setView('profile')}
      />}
      {view === 'admin' && account && isAdministrator(account.role) && <Admin
        key={user?.uid}
        t={t}
        money={money}
        actorUid={user?.uid}
        actorRole={account.role}
        onChange={() => void loadRestaurants()}
      />}
    </main>
    {canShop && count > 0 && view !== 'cart' && <button className="fresh-floating-basket" onClick={() => setView('cart')}><Icon name="bag" /><strong>{count} {t('أصناف', 'items')} · {money(subtotal)}</strong><span>{t('عرض السلة', 'View basket')} <Icon name="arrow" size={19} /></span></button>}
    {isAdministrator(account?.role) ? <nav className="mobile-bottom-nav admin-mobile-nav" aria-label={t('تنقل الإدارة', 'Administration navigation')}>{([
      ['overview', 'home', t('الإدارة', 'Dashboard')], ['orders', 'orders', t('الطلبات', 'Orders')], ['restaurants', 'bag', t('المطاعم', 'Restaurants')], ['users', 'user', t('المستخدمون', 'Users')], ['delivery-areas', 'settings', t('مناطق التوصيل', 'Areas')], ['settings', 'settings', t('الإعدادات', 'Settings')]
    ] as const).map(([section, icon, label]) => <button
      key={section}
      className={view === 'admin' && (adminSection === section || (section === 'restaurants' && ['menu', 'restaurant-form'].includes(adminSection))) ? 'active' : ''}
      aria-current={view === 'admin' && adminSection === section ? 'page' : undefined}
      onClick={() => {
        setAdminSection(section);
        setView('admin');
      }}
    ><Icon name={icon} /><span>{label}</span></button>)}
      <button
        className={view === 'profile' ? 'active' : ''}
        aria-current={view === 'profile' ? 'page' : undefined}
        onClick={() => setView('profile')}
      ><Icon name="user" /><span>{t('حسابي', 'Account')}</span></button>
    </nav> : <><nav className="mobile-bottom-nav" aria-label={t('التنقل السريع', 'Quick navigation')}><button className={view === 'browse' ? 'active' : ''} onClick={() => setView('browse')}><Icon name="home" /><span>{t('الرئيسية', 'Home')}</span></button>{isRestaurant ? <button
      className={view === 'workspace' ? 'active' : ''}
      onClick={() => setView('workspace')}
    ><Icon name="food" /><span>{t('مطاعمي', 'My restaurants')}</span></button> : <button onClick={() => {
      setView('browse');
      setTimeout(() => {
        const mobileSearch = document.getElementById('mobile-food-search');
        const search = mobileSearch?.getClientRects().length ? mobileSearch : document.getElementById('desktop-food-search');
        search?.focus();
      }, 100);
    }}><Icon name="search" /><span>{t('بحث', 'Search')}</span></button>}{!canShop ? <button className={view === ordersView ? 'active' : ''} onClick={() => setView(ordersView)}><Icon name="orders" /><span>{t('الطلبات', 'Orders')}</span></button> : <button className={view === 'cart' ? 'active' : ''} onClick={() => setView('cart')}><Icon name="bag" /><span>{t('السلة', 'Cart')}{count ? ` (${count})` : ''}</span></button>}<button className={view === 'profile' ? 'active' : ''} onClick={() => user ? setView('profile') : setLogin(true)}><Icon name="user" /><span>{!canShop ? t('الحساب', 'Account') : t('حسابي', 'Profile')}</span></button></nav></>}
    <footer><div className="brand">{t('كابيندا', 'Kapinda')} <span>♡</span></div><p>{t('طعم محلي، وناس من عندنا.', 'Local flavours. Familiar faces.')}</p><small>{t('القناطر الخيرية', 'Al Qanater El Khayria')}</small><p><a
      className="footer-facebook"
      href="https://web.facebook.com/profile.php?id=61595233080545"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('كابيندا على فيسبوك', 'Kapinda on Facebook')}
    ><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12a12 12 0 1 0-13.875 11.854v-8.385H7.078V12h3.047V9.356c0-3.008 1.792-4.67 4.533-4.67 1.313 0 2.686.234 2.686.234v2.953h-1.513c-1.49 0-1.956.925-1.956 1.874V12h3.328l-.532 3.469h-2.796v8.385A12 12 0 0 0 24 12Z" /></svg></a></p>
      {view === 'cart' && deliveryFee !== undefined && <small className="routing-attribution">
        {quote?.provider === 'geoapify' && <>Powered by <a href="https://www.geoapify.com/">Geoapify</a> · </>}
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
      </small>}
    </footer>
    {notice && <div className="toast" role="status">✓ {notice}</div>}
    {login && <div className="overlay" onClick={() => setLogin(false)}>
      <section
        className="modal login-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t('تسجيل الدخول', 'Sign in')}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === 'Escape') setLogin(false); }}
      >
        <button className="close" aria-label={t('إغلاق', 'Close')} onClick={() => setLogin(false)}>×</button>
        <span className="eyebrow">{t('أهلاً بك في كابيندا', 'WELCOME TO KAPINDA')}</span>
        <h2>{t('تسجيل الدخول', 'Sign in')}</h2>
        <p className="muted">{t('اختر طريقة الدخول أو إنشاء حساب جديد.', 'Choose a method to sign in or create an account.')}</p>
        {!auth && <p className="alert">{t('تسجيل الدخول غير متاح حالياً.', 'Sign-in is currently unavailable.')}</p>}
        {authFailure && <p className="alert" role="alert">{authErrorMessage(authFailure.error, t)}</p>}
        <button className="google full login-google" disabled={busy || !auth} onClick={() => void action(googleSignIn, true)}>
          <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path
            fill="#4285F4"
            d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.8-3.5 6.1-8.7 6.1-14.9Z"
          /><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.6l-6.6-5a12.3 12.3 0 0 1-18.3-6.5H5.8v5.2A20 20 0 0 0 24 44Z" /><path fill="#FBBC05" d="M12.6 27.9a12 12 0 0 1 0-7.8v-5.2H5.8a20 20 0 0 0 0 18.2Z" /><path
              fill="#EA4335"
              d="M24 11.9c3 0 5.6 1 7.7 3l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 14.9l6.8 5.2A12 12 0 0 1 24 11.9Z"
            /></svg>
          {t('المتابعة باستخدام Google', 'Continue with Google')}
        </button>
        <div className="login-divider"><span>{t('أو', 'or')}</span></div>
        <PhoneLogin t={t} disabled={busy || !auth} />
      </section>
    </div>}
  </>;
}
export function message(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong / حدث خطأ'; }
