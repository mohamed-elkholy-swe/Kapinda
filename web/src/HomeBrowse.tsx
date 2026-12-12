import { defaultHomeSettings, type HomeSettings } from './HomeSettings';
import { sortStores, storeAvailability, type StoreSort, type StoreAvailability } from './storeSort';
import useAutoRefresh from './useAutoRefresh';
import useFavorites from './useFavorites';
import { api } from './api';
import useRestaurantCategories from './useRestaurantCategories';
import { categoryKey, restaurantCategoryLabel } from './restaurantCategories';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Icon from './Icon';
import Announcement from './Announcement';
import RestaurantImage from './RestaurantImage';
import { foodEmoji } from './visuals';
import type { RestaurantSummary, StoreType } from './types';
import type { Translate } from './Orders';
type Props = { actorUid?: string; restaurants: RestaurantSummary[]; loading: boolean; t: Translate; search: string; setSearch: (value: string) => void; category: string; setCategory: (value: string) => void; onOpen: (r: RestaurantSummary, offers?: boolean) => void; onRetry: () => void };
export default function HomeBrowse({ actorUid, restaurants, loading, t, search, setSearch, category, setCategory, onOpen, onRetry }: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    const refresh = () => setNow(new Date());
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh)
    };
  }, []);
  const availabilityLabel = (status: StoreAvailability) => status === 'inactive' ? t('غير نشط', 'Not active') : t('مغلق حالياً', 'Closed');
  const [mainCategory, setMainCategory] = useState<StoreType>('food');
  const [settings, setSettings] = useState<HomeSettings>(defaultHomeSettings);
  useEffect(() => {
    let live = true;
    api<HomeSettings>('/home-settings').then(v => { if (live) setSettings(v) }).catch(() => { });
    return () => { live = false };
  }, []);
  useAutoRefresh(async () => setSettings(await api<HomeSettings>('/home-settings')));
  const [matches, setMatches] = useState<{ query: string; ids: string[] }>({ query: '', ids: [] });
  const [searchError, setSearchError] = useState(false);
  const [searchRetry, setSearchRetry] = useState(0);
  const query = search.trim().toLowerCase();
  useEffect(() => {
    if (!query) {
      setSearchError(false);
      return;
    }
    let cancelled = false;
    setSearchError(false);
    const timer = window.setTimeout(() => {
      api<RestaurantSummary[]>(`/restaurants/summaries?search=${encodeURIComponent(query)}`).then(rows => {
        if (!cancelled) setMatches({ query, ids: rows.map(r => r.id) });
      }).catch(() => { if (!cancelled) setSearchError(true); });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, searchRetry]);
  const [filters, setFilters] = useState(false), [sort, setSort] = useState<StoreSort>('recommended'), [onlyFavourites, setOnlyFavourites] = useState(false);
  const { favorites: favourites, error: favoritesError } = useFavorites(actorUid);
  const { categories: savedCategories } = useRestaurantCategories();
  const selectedCategory = categoryKey(category);
  const label = (value: string) => restaurantCategoryLabel(value, savedCategories, t);
  const stores = restaurants.filter(r => (r.storeType || 'food') === mainCategory);
  const categories = [...new Set(stores.map(r => categoryKey(r.category)).filter(Boolean))];
  const visible = useMemo(() => {
    const list = stores.filter(r => (!selectedCategory || categoryKey(r.category) === selectedCategory) && (!onlyFavourites || favourites.includes(r.id)) && (!query || [r.name, r.nameAr, r.nameEn, r.category, label(r.category)].join(' ').toLowerCase().includes(query) || (matches.query === query && matches.ids.includes(r.id))));
    return sortStores(list, sort, now);
  }, [restaurants, mainCategory, selectedCategory, onlyFavourites, favourites, query, matches, sort, savedCategories, t, now]);
  function submit(e: FormEvent) {
    e.preventDefault();
    document.getElementById('restaurants')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const searchField = (mobile = false) => <form className={mobile ? 'fresh-search mobile-search' : 'fresh-search hero-search'} onSubmit={submit}><Icon name="search" /><input
    id={mobile ? "mobile-food-search" : "desktop-food-search"}
    aria-label={t('ابحث عن مطعم أو أكلة', 'Search restaurants or dishes')}
    placeholder={t('نفسك في إيه النهارده؟', 'What are you craving?')}
    value={search}
    onChange={e => setSearch(e.target.value)}
  /><button className="primary">{t('بحث', 'Search')}</button></form>;
  const mainCategories: { id: StoreType; name: string; icon: 'food' | 'groceries' | 'pharmacy'; soon: boolean }[] = [
    { id: 'food', name: t('مطاعم', 'Food'), icon: 'food', soon: false },
    { id: 'groceries', name: t('بقالة', 'Groceries'), icon: 'groceries', soon: settings.groceriesComingSoon },
    { id: 'pharmacy', name: t('صيدلية', 'Pharmacy'), icon: 'pharmacy', soon: settings.pharmacyComingSoon }];
  const isComingSoon = mainCategories.find(c => c.id === mainCategory)?.soon;
  const announcement = t(settings.announcementAr, settings.announcementEn).trim();
  return <div className="fresh-home new-home">
    <div className="banner-search">{searchField()}</div>
    <Announcement message={announcement} t={t} />
    <section className="home-offers"><div className="home-section-title"><h2>{t('العروض والخصومات', 'Offers & special deals')}</h2><span className="offer-tag">%</span></div>{settings.offers.length ? <div className="offer-scroll">{settings.offers.map((offer, i) => {
      const restaurant = restaurants.find(r => r.id === offer.restaurantId);
      return <article className={'home-offer citrus-classic-offer offer-' + i % 3} key={i}><span aria-hidden="true" className="offer-decoration">%</span><div className="offer-copy"><small>{restaurant ? restaurant.name : t('عرض خاص', 'SPECIAL OFFER')}</small><h3>{t(offer.titleAr, offer.titleEn)}</h3>{t(offer.descriptionAr, offer.descriptionEn).trim() && <p>{t(offer.descriptionAr, offer.descriptionEn)}</p>}{restaurant && storeAvailability(restaurant, now) === 'open' && <button type="button" className="offer-restaurant-link" onClick={() => onOpen(restaurant, true)}>{t('تسوق العروض', 'Shop offers')} <Icon name="arrow" size={15} /></button>}{offer.restaurantId && (!restaurant || storeAvailability(restaurant, now) !== 'open') && <small>{restaurant ? availabilityLabel(storeAvailability(restaurant, now)) : t('المطعم غير متاح', 'Restaurant unavailable')}</small>}</div>{restaurant && <div className="offer-store-logo"><RestaurantImage
        src={restaurant.photoUrl}
        name={restaurant.name}
        fallback={foodEmoji(restaurant.category)}
      /></div>}</article>
    })}</div> : <div className="offers-empty"><span><Icon name="gift" size={26} /></span><p>{t('ترقب عروضنا القادمة', 'Stay tuned for upcoming deals')}</p></div>}</section>
    <section className="home-main-categories"><h2>{t('ماذا تريد أن تطلب؟', 'What would you like to order?')}</h2><div className="main-category-grid">{mainCategories.map(c => <button
      key={c.id}
      className={'main-category ' + (mainCategory === c.id ? 'chosen ' : '') + (c.soon ? 'coming-soon' : '')}
      aria-pressed={mainCategory === c.id}
      onClick={() => {
        setMainCategory(c.id);
        setCategory('');
        setSearch('');
        setOnlyFavourites(false);
      }}
    ><span className="main-category-art" aria-hidden="true"><Icon name={c.icon} size={40} /></span><strong>{c.name}</strong>{c.soon && <small>{t('قريباً', 'Coming soon')}</small>}</button>)}</div></section>
    {isComingSoon ? <section className="coming-soon-panel"><span aria-hidden="true"><Icon name={mainCategory === 'pharmacy' ? 'pharmacy' : 'groceries'} size={64} /></span><h2>{t('قريباً', 'Coming soon')}</h2><p>{t('نعمل على توفير هذه الخدمة في منطقتك.', 'We are working on bringing this service to your area.')}</p><button onClick={() => setMainCategory('food')}>{t('تصفح المطاعم', 'Browse food')}</button></section> : <> <div className="food-categories" aria-label={t('تصنيفات المطاعم', 'Restaurant categories')}><button className={!category ? 'selected' : ''} aria-pressed={!category} onClick={() => setCategory('')}><span className="category-bubble"><Icon name="grid" size={27} /></span><span>{t('الكل', 'All')}</span></button>{categories.map(c => <button
      className={selectedCategory === c ? 'selected' : ''}
      aria-pressed={selectedCategory === c}
      key={c}
      onClick={() => setCategory(selectedCategory === c ? '' : c)}
    ><span className="category-bubble food-bubble">{foodEmoji(c)}</span><span>{label(c)}</span></button>)}</div>
      <section id="restaurants" className="fresh-restaurants">{favoritesError && <p className="alert" role="alert">{favoritesError}</p>}<div className="restaurant-list-tabs" role="group" aria-label={t('قوائم المطاعم', 'Restaurant lists')}><button className={!onlyFavourites ? 'selected' : ''} aria-pressed={!onlyFavourites} onClick={() => setOnlyFavourites(false)}><Icon name="grid" size={18} />{t('كل المتاجر', 'All stores')}</button><button
        className={onlyFavourites ? 'selected' : ''}
        aria-pressed={onlyFavourites}
        onClick={() => {
          setOnlyFavourites(true);
          setSearch('');
          setCategory('');
        }}
      ><Icon name="heart" size={18} />{t('المفضلة', 'Favourites')}<span>{stores.filter(r => favourites.includes(r.id)).length}</span></button></div><div className="section-heading"><div><span className="eyebrow">{t('طعم محلي، اختيارك أنت', 'GOOD FOOD. CLOSE TO HOME.')}</span><h2>{search ? t('نتائج البحث', 'Find your next favourite') : onlyFavourites ? t('مطاعمك المفضلة', 'Your favourites') : t('مطاعم تستاهل تجربها', 'Popular near you')}</h2></div><button className={'filter-button ' + (filters ? 'active' : '')} aria-expanded={filters} onClick={() => setFilters(!filters)}><Icon name="filter" size={18} />{t('تصفية', 'Filters')}</button></div>{filters && <div className="filter-panel panel"><label>{t('ترتيب حسب', 'Sort by')}<select value={sort} onChange={e => setSort(e.target.value as StoreSort)}><option value="recommended">{t('الترتيب الافتراضي', 'Recommended')}</option><option value="rating">{t('الأعلى تقييماً', 'Highest rated')}</option></select></label></div>}
        {query && matches.query !== query && !searchError && <p role="status">{t('جاري البحث…', 'Searching…')}</p>}{searchError && <p role="alert">{t('تعذر البحث عن الأصناف.', 'Could not search dishes.')} <button onClick={() => setSearchRetry(value => value + 1)}>{t('إعادة المحاولة', 'Retry')}</button></p>}
        {loading ? <div className="fresh-card-grid" aria-label={t('جاري تحميل المطاعم', 'Loading restaurants')} aria-busy="true">{[1, 2, 3].map(n => <div className="restaurant-skeleton" key={n}><div /><span /><span /></div>)}</div> : visible.length ? <div className="fresh-card-grid">{visible.map(r => {
          const status = storeAvailability(r, now), unavailable = status !== 'open';
          return <article
            className="fresh-restaurant-card citrus-restaurant-row"
            key={r.id}
            data-unavailable={unavailable}
            data-availability={status}
          ><button
            disabled={unavailable}
            className="citrus-restaurant-link"
            aria-label={t('فتح مطعم ', 'Open restaurant ') + r.name}
            onClick={() => onOpen(r)}
          ><div className="citrus-restaurant-logo"><RestaurantImage src={r.photoUrl} name={r.name} fallback={foodEmoji(r.category)} /></div><div className="citrus-restaurant-copy"><h3>{r.name}</h3>{r.description?.trim() && <p>{r.description}</p>}<span className="fresh-rating"><Icon name="star" size={15} />{r.ratingCount ? `${r.rating} (${r.ratingCount})` : t('جديد · لا توجد تقييمات', 'New · no ratings yet')}</span></div>{!unavailable && <Icon name="arrow" size={18} />}</button>{unavailable && <span className="store-unavailable" data-status={status}>{availabilityLabel(status)}</span>}</article>
        })}</div> : <div className="empty fresh-empty"><Icon name="search" size={36} /><h3>{onlyFavourites && !favourites.some(id => stores.some(r => r.id === id)) ? t('قائمة المفضلة لسه فاضية', 'Your favourites list is empty') : restaurants.length ? t('مفيش نتائج مطابقة', 'No matches just yet') : t('المطاعم هتظهر هنا', 'Your local kitchens will appear here')}</h3><p>{onlyFavourites ? t('اضغط على علامة القلب فوق صورة أي مطعم عشان تحفظه هنا.', 'Tap the heart on a restaurant photo to save it here.') : t('جرّب بحث أو تصنيف مختلف.', 'Try another search or category.')}</p><button onClick={() => {
          setSearch('');
          setCategory('');
          setOnlyFavourites(false);
          if (!stores.length) onRetry();
        }}>{t('حاول تاني', 'Try again')}</button></div>}
      </section></>}</div>;
}
