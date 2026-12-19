import { cuisineIconPosition, cuisineKey } from './cuisines';
import { defaultHomeSettings, type HomeSettings } from './HomeSettings';
import ItemOfferCard, { type ItemOffer } from './ItemOfferCard';
import { sortStores, storeAvailability, type StoreSort, type StoreAvailability } from './storeSort';
import useAutoRefresh from './useAutoRefresh';
import useFavorites from './useFavorites';
import { api } from './api';
import useRestaurantCategories from './useRestaurantCategories';
import { categoryKey, findRestaurantCategory, restaurantCategoryLabel } from './restaurantCategories';
import { useEffect, useState, type FormEvent } from 'react';
import Icon from './Icon';
import Announcement from './Announcement';
import OrderingNotice from './OrderingNotice';
import RestaurantImage from './RestaurantImage';
import RetryImage from './RetryImage';
import { foodEmoji } from './visuals';
import type { RestaurantSummary, StoreType } from './types';
import type { Translate } from './Orders';
type Props = { searchOpen: boolean; setSearchOpen: (open: boolean) => void; actorUid?: string; restaurants: RestaurantSummary[]; loading: boolean; t: Translate; search: string; setSearch: (value: string) => void; category: string; setCategory: (value: string) => void; onOpen: (r: RestaurantSummary, offers?: boolean) => void; onRetry: () => void };
export default function HomeBrowse({ searchOpen, setSearchOpen, actorUid, restaurants, loading, t, search, setSearch, category, setCategory, onOpen, onRetry }: Props) {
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
  const [itemOffers, setItemOffers] = useState<ItemOffer[]>([]);
  const itemOffersByStore = new Map<string, ItemOffer[]>();
  for (const offer of itemOffers) {
    if (!offer.itemNameAr || !offer.itemNameEn) continue;
    const group = itemOffersByStore.get(offer.restaurantId);
    if (group) group.push(offer);
    else itemOffersByStore.set(offer.restaurantId, [offer]);
  }
  const storesWithDeals = restaurants.filter(restaurant => itemOffersByStore.has(restaurant.id));
  useEffect(() => {
    let live = true;
    api<HomeSettings>('/home-settings').then(v => { if (live) setSettings(v) }).catch(() => { });
    api<ItemOffer[]>('/restaurants/item-offers')
      .then(value => { if (live) setItemOffers(value); }).catch(() => { });
    return () => { live = false };
  }, []);
  useAutoRefresh(async () => setSettings(await api<HomeSettings>('/home-settings')));
  useAutoRefresh(async () => setItemOffers(await api<ItemOffer[]>('/restaurants/item-offers')));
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
    const request = new AbortController();
    setSearchError(false);
    const timer = window.setTimeout(() => {
      api<RestaurantSummary[]>(`/restaurants/summaries?search=${encodeURIComponent(query)}`, { signal: request.signal }).then(rows => {
        if (!cancelled) setMatches({ query, ids: rows.map(r => r.id) });
      }).catch(() => { if (!cancelled) setSearchError(true); });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      request.abort();
    };
  }, [query, searchRetry]);
  const [filters, setFilters] = useState(false), [sort, setSort] = useState<StoreSort>('recommended'), [onlyFavourites, setOnlyFavourites] = useState(false);
  const { favorites: favourites, error: favoritesError } = useFavorites(actorUid);
  const { categories: savedCategories, loading: categoriesLoading, error: categoryError, reload: reloadCategories } = useRestaurantCategories();
  const food = mainCategory === 'food';
  const keyFor = (value: string) => food ? cuisineKey(value, savedCategories)
    : findRestaurantCategory(value, savedCategories)?.id ?? categoryKey(value);
  const selectedCategory = keyFor(category);
  const stores = restaurants.filter(r => (r.storeType || 'food') === mainCategory);
  const categoryIds = (store: RestaurantSummary) => [...new Set([store.category, ...(store.additionalCategories ?? [])].map(keyFor))];
  const counts = new Map<string, number>();
  for (const store of stores) {
    for (const id of categoryIds(store)) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const label = (value: string) => restaurantCategoryLabel(value, savedCategories, t);
  function categoryArt(id: string) {
    const entry = findRestaurantCategory(id, savedCategories);
    const fallback = <span aria-hidden="true" className="cuisine-art extra-category">{foodEmoji(id)}</span>;
    if (entry?.iconUrl) return <RetryImage src={entry.iconUrl} className="cuisine-art" alt="" decoding="async" fallback={() => fallback} />;
    if (entry?.iconIndex != null) return <span aria-hidden="true" className="cuisine-art cuisine-sprite" style={{ backgroundPosition: cuisineIconPosition(entry.iconIndex) }} />;
    return fallback;
  }
  const tiles = savedCategories.filter(entry => (food && (entry.iconIndex != null || entry.iconUrl)) || counts.has(entry.id));
  const categories = [...new Set([...tiles.map(tile => tile.id), ...counts.keys()])];
  const categoryLabel = t('أقسام المطاعم', 'Restaurant categories');
  const browseTypes = food && searchOpen && !query && !category && !onlyFavourites;
  useEffect(() => {
    if (searchOpen) setOnlyFavourites(false);
  }, [searchOpen]);
  function closeSearch() {
    setSearchOpen(false);
    setSearch('');
    setCategory('');
  }
  const queryCategory = query ? keyFor(query) : '';
  const visible = sortStores(stores.filter(restaurant => {
    const keys = categoryIds(restaurant);
    if (selectedCategory && !keys.includes(selectedCategory)) return false;
    if (onlyFavourites && !favourites.includes(restaurant.id)) return false;
    if (!query || keys.includes(queryCategory) || (matches.query === query && matches.ids.includes(restaurant.id))) return true;
    const names = keys.flatMap(key => {
      const saved = findRestaurantCategory(key, savedCategories);
      return [key, saved?.nameAr, saved?.nameEn];
    });
    return [restaurant.name, restaurant.nameAr, restaurant.nameEn, ...names]
      .join(' ').toLowerCase().includes(query);
  }), sort, now);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!query && !searchOpen) return;
    document.getElementById(browseTypes ? 'browse-types' : 'restaurants')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const searchField = <form className="fresh-search hero-search" onSubmit={submit}><Icon name="search" /><input
    type="text" inputMode="search" enterKeyHint="search"
    aria-label={t('ابحث عن مطعم أو أكلة', 'Search restaurants or dishes')}
    placeholder={food ? t('ابحث عن أكلة أو مطعم', 'Search dishes or restaurants') : t('ابحث عن متجر أو منتج', 'Search stores or products')}

    onKeyDown={e => { if (e.key === 'Escape') { e.currentTarget.blur(); closeSearch(); } }}
    value={search}
    onChange={e => setSearch(e.target.value)}
  /><button className="primary">{t('بحث', 'Search')}</button></form>;
  const mainCategories: { id: StoreType; name: string; icon: 'food' | 'groceries' | 'pharmacy'; soon: boolean }[] = [
    { id: 'food', name: t('كل المطاعم', 'All restaurants'), icon: 'food', soon: Boolean(settings.restaurantsComingSoon) },
    { id: 'groceries', name: t('بقالة', 'Groceries'), icon: 'groceries', soon: settings.groceriesComingSoon },
    { id: 'pharmacy', name: t('صيدلية', 'Pharmacy'), icon: 'pharmacy', soon: settings.pharmacyComingSoon }];
  const isComingSoon = mainCategories.find(c => c.id === mainCategory)?.soon;
  const announcement = t(settings.announcementAr, settings.announcementEn).trim();
  return <div className="fresh-home new-home">
    {settings.ordersEnabled === false && <OrderingNotice t={t} />}
    {settings.announcementVisible !== false && <Announcement message={announcement} t={t} />}
    {categoryError && <p role="alert">{t('تعذر تحميل التصنيفات.', 'Could not load categories.')} <button onClick={() => void reloadCategories()}>{t('إعادة المحاولة', 'Retry')}</button></p>}
    <div className={searchOpen ? 'banner-search search-open' : 'banner-search'}>
      {searchOpen && <div className="search-title">
        <h2>{t('بحث', 'Search')}</h2>
        <button aria-expanded={filters} aria-label={t('تصفية', 'Filters')} onClick={() => setFilters(!filters)}><Icon name="filter" /></button>
      </div>}
      {searchField}
    </div>
    {searchOpen && filters && <div className="filter-panel panel"><label>{t('ترتيب حسب', 'Sort by')}<select value={sort} onChange={e => setSort(e.target.value as StoreSort)}><option value="recommended">{t('الترتيب الافتراضي', 'Recommended')}</option><option value="rating">{t('الأعلى تقييماً', 'Highest rated')}</option></select></label></div>}
    {!searchOpen && <>
    <section className="home-offers"><div className="home-section-title"><h2>{t('العروض والخصومات', 'Offers & special deals')}</h2><span className="offer-tag">%</span></div>{(storesWithDeals.length > 0 || settings.offers.length > 0) ? <div className="offer-scroll">
      {settings.offers.map((offer, i) => {
      const restaurant = restaurants.find(r => r.id === offer.restaurantId);
      return <article className={'home-offer citrus-classic-offer offer-' + i % 3} key={offer.id ?? 'manual-' + i}><span aria-hidden="true" className="offer-decoration">%</span><div className="offer-copy"><small>{restaurant ? restaurant.name : t('عرض خاص', 'SPECIAL OFFER')}</small><h3>{t(offer.titleAr, offer.titleEn)}</h3>{offer.discountPercent != null && <strong>{t(`خصم ${offer.discountPercent}٪`, `${offer.discountPercent}% off`)}</strong>}{t(offer.descriptionAr, offer.descriptionEn).trim() && <p>{t(offer.descriptionAr, offer.descriptionEn)}</p>}{restaurant && storeAvailability(restaurant, now) === 'open' && <button type="button" className="offer-restaurant-link" onClick={() => onOpen(restaurant, true)}>{t('تسوق العروض', 'Shop offers')} <Icon name="arrow" size={15} /></button>}{offer.restaurantId && (!restaurant || storeAvailability(restaurant, now) !== 'open') && <small>{restaurant ? availabilityLabel(storeAvailability(restaurant, now)) : t('المطعم غير متاح', 'Restaurant unavailable')}</small>}</div>{restaurant && <div className="offer-store-logo"><RestaurantImage
        src={restaurant.photoUrl}
        name={restaurant.name}
        fallback={foodEmoji(restaurant.category)}
      /></div>}</article>
    })}{storesWithDeals.map(restaurant => <ItemOfferCard key={restaurant.id} restaurant={restaurant}
        items={itemOffersByStore.get(restaurant.id)!} t={t} now={now} onOpen={() => onOpen(restaurant, true)} />)}</div> : <div className="offers-empty"><span><Icon name="gift" size={26} /></span><p>{t('ترقب عروضنا القادمة', 'Stay tuned for upcoming deals')}</p></div>}</section>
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
    >
      <span className="main-category-art" aria-hidden="true"><Icon name={c.icon} size={28} /></span>
      <span className="main-category-copy"><strong>{c.name}</strong>{c.soon && <small>{t('قريباً', 'Coming soon')}</small>}</span>
    </button>)}</div></section>
    </>}
    {isComingSoon ? <section className="coming-soon-panel"><span aria-hidden="true"><Icon name={mainCategory === 'food' ? 'food' : mainCategory === 'pharmacy' ? 'pharmacy' : 'groceries'} size={64} /></span><h2>{t('قريباً', 'Coming soon')}</h2><p>{t('نعمل على توفير هذه الخدمة في منطقتك.', 'We are working on bringing this service to your area.')}</p>{mainCategories.filter(c => !c.soon).slice(0, 1).map(c => <button key={c.id} onClick={() => setMainCategory(c.id)}>{c.name}</button>)}</section> : <> {browseTypes && <section id="browse-types">
        <h2>{t('تصفح حسب النوع', 'Browse by type')}</h2>
        <div className="cuisine-grid">{categories.map(id => {
          const count = counts.get(id) ?? 0;
          return <button type="button" key={id} onClick={() => {
            setCategory(id);
            requestAnimationFrame(() => document.getElementById('restaurants')?.scrollIntoView({ block: 'start' }));
          }}>
            <span className="cuisine-visual">{categoryArt(id)}</span>
            <strong>{label(id)}</strong>
            <small>{count.toLocaleString(t('ar-EG', 'en-EG'))} {t('مطعم', count === 1 ? 'restaurant' : 'restaurants')}</small>
          </button>;
        })}</div>
      </section>}
      {!browseTypes && (food ? <section className="home-cuisines">
        <h2>{categoryLabel}</h2>
        <div className="dish-strip" role="group" aria-label={categoryLabel} aria-busy={categoriesLoading}>
          <button type="button" aria-pressed={!selectedCategory} onClick={() => setCategory('')}>
            <span className="cuisine-visual"><Icon name="grid" size={24} /></span>
            <span className="cuisine-label">{t('الكل', 'All')}</span>
          </button>
          {categories.map(id => <button
            type="button"
            key={id}
            aria-pressed={selectedCategory === id}
            onClick={() => setCategory(selectedCategory === id ? '' : id)}
          >
            <span className="cuisine-visual">{categoryArt(id)}</span>
            <span className="cuisine-label">{label(id)}</span>
          </button>)}
        </div>
      </section> : <div className="food-categories" role="group" aria-label={categoryLabel}><button className={!category ? 'selected' : ''} aria-pressed={!category} onClick={() => setCategory('')}><span className="category-bubble"><Icon name="grid" size={27} /></span><span>{t('الكل', 'All')}</span></button>{categories.map(c => <button
      className={selectedCategory === c ? 'selected' : ''}
      aria-pressed={selectedCategory === c}
      key={c}
      onClick={() => setCategory(selectedCategory === c ? '' : c)}
    ><span className="category-bubble food-bubble">{categoryArt(c)}</span><span>{label(c)}</span></button>)}</div>
)}
      {!browseTypes && <section id="restaurants" className="fresh-restaurants">{favoritesError && <p className="alert" role="alert">{favoritesError}</p>}<div className="restaurant-list-tabs" role="group" aria-label={t('قوائم المطاعم', 'Restaurant lists')}><button className={!onlyFavourites ? 'selected' : ''} aria-pressed={!onlyFavourites} onClick={() => { setOnlyFavourites(false); setCategory(''); }}><Icon name="grid" size={18} />{food ? t('كل المطاعم', 'All restaurants') : t('كل المتاجر', 'All stores')}</button><button
        className={onlyFavourites ? 'selected' : ''}
        aria-pressed={onlyFavourites}
        onClick={() => {
          setSearchOpen(false); setOnlyFavourites(true);
          setSearch('');
          setCategory('');
        }}
      ><Icon name="heart" size={18} />{t('المفضلة', 'Favourites')}<span>{stores.filter(r => favourites.includes(r.id)).length}</span></button></div><div className="section-heading"><div><span className="eyebrow">{t('طعم محلي، اختيارك أنت', 'GOOD FOOD. CLOSE TO HOME.')}</span><h2>{search ? t('نتائج البحث', 'Find your next favourite') : onlyFavourites ? t('مطاعمك المفضلة', 'Your favourites') : t('مطاعم تستاهل تجربها', 'Popular near you')}</h2></div>{!searchOpen && <button className={'filter-button ' + (filters ? 'active' : '')} aria-expanded={filters} onClick={() => setFilters(!filters)}><Icon name="filter" size={18} />{t('تصفية', 'Filters')}</button>}</div>{!searchOpen && filters && <div className="filter-panel panel"><label>{t('ترتيب حسب', 'Sort by')}<select value={sort} onChange={e => setSort(e.target.value as StoreSort)}><option value="recommended">{t('الترتيب الافتراضي', 'Recommended')}</option><option value="rating">{t('الأعلى تقييماً', 'Highest rated')}</option></select></label></div>}
        {query && matches.query !== query && !searchError && <p role="status">{t('جاري البحث…', 'Searching…')}</p>}{searchError && <p role="alert">{t('تعذر البحث عن الأصناف.', 'Could not search dishes.')} <button onClick={() => setSearchRetry(value => value + 1)}>{t('إعادة المحاولة', 'Retry')}</button></p>}
        {loading ? <div className="fresh-card-grid" aria-label={t('جاري تحميل المطاعم', 'Loading restaurants')} aria-busy="true">{[1, 2, 3].map(n => <div className="restaurant-skeleton" key={n}><div /><span /><span /></div>)}</div> : visible.length ? <div className="fresh-card-grid">{visible.map(r => {
          const status = storeAvailability(r, now), unavailable = status !== 'open';
          return <article
            className={"fresh-restaurant-card citrus-restaurant-row" + (food ? " dining-row" : "")}
            key={r.id}
            data-unavailable={unavailable}
            data-availability={status}
          ><button
            disabled={unavailable}
            className="citrus-restaurant-link"
            aria-label={unavailable ? r.name + ' · ' + availabilityLabel(status) : t('فتح مطعم ', 'Open restaurant ') + r.name}
            onClick={() => onOpen(r)}
          ><div className="citrus-restaurant-logo"><RestaurantImage src={r.photoUrl} name={r.name} fallback={foodEmoji(r.category)} /></div><div className="citrus-restaurant-copy"><h3>{r.name}</h3>{r.description?.trim() && <p>{r.description}</p>}<span className="fresh-rating"><Icon name="star" size={15} />{r.ratingCount ? `${r.rating} (${r.ratingCount})` : t('جديد · لا توجد تقييمات', 'New · no ratings yet')}</span>{unavailable && <span className="store-unavailable" data-status={status}>{availabilityLabel(status)}</span>}</div></button></article>
        })}</div> : <div className="empty fresh-empty"><Icon name="search" size={36} /><h3>{onlyFavourites && !favourites.some(id => stores.some(r => r.id === id)) ? t('قائمة المفضلة لسه فاضية', 'Your favourites list is empty') : restaurants.length ? t('مفيش نتائج مطابقة', 'No matches just yet') : t('المطاعم هتظهر هنا', 'Your local kitchens will appear here')}</h3><p>{onlyFavourites ? t('اضغط على علامة القلب فوق صورة أي مطعم عشان تحفظه هنا.', 'Tap the heart on a restaurant photo to save it here.') : t('جرّب بحث أو تصنيف مختلف.', 'Try another search or category.')}</p><button onClick={() => {
          setSearch('');
          setCategory('');
          setOnlyFavourites(false);
          if (!stores.length) onRetry();
        }}>{t('حاول تاني', 'Try again')}</button></div>}
      </section>}</>}</div>;
}
