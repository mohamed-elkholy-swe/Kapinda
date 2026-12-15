import { localizedRestaurantAddress } from './restaurantLocation';
import QuantityStepper from './QuantityStepper';
import { localizedDeliveryTime, localizedClock, restaurantIsOpen } from './restaurantDisplay';
import useFavorites from './useFavorites';
import { menuCategoryLabel } from './menuCategories';
import useRestaurantCategories from './useRestaurantCategories';
import { restaurantCategoryLabel } from './restaurantCategories';
import ProductDetails from './ProductDetails';
import DishCard from './DishCard';
import MenuCategory from './MenuCategory';
import { useEffect, useRef, useState } from 'react';
import RestaurantImage from './RestaurantImage';
import Icon from './Icon';
import type { Offer } from './HomeSettings';
import type { Account, Line, MenuItem, ProductSelection, Restaurant } from './types';
import type { Translate } from './Orders';
import { foodEmoji } from './visuals';
import { configurationKey, appearsInOffersCategory, effectivePrice, startingPrice, localizedItemName, displayedDiscount } from './productOptions';
import './restaurant-compact.css';

type Props = {
  openOffers?: boolean; account: Account | null; actorUid?: string; onLogin: () => void; onRated: () => Promise<void>;
  restaurant: Restaurant; cart: Line[]; t: Translate; money: (n: number) => string;
  promotions: Offer[];
  onBack: () => void; onReviews: () => void; onAdd?: (item: MenuItem, selections?: ProductSelection[]) => void;
  onQuantity: (lineKey: string, delta: number) => void;
};
export default function RestaurantPage({ openOffers, restaurant, promotions, actorUid, onLogin, cart, t, money, onBack, onReviews, onAdd, onQuantity }: Props) {
  const favorites = useFavorites(actorUid);
  const details = restaurant.details;
  const mapUrl = details?.mapsUrl && /^https?:\/\//i.test(details.mapsUrl) ? details.mapsUrl :
    details && Number.isFinite(details.latitude) && Number.isFinite(details.longitude) && (details.latitude !== 0 || details.longitude !== 0) ?
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(details.latitude + ',' + details.longitude)}` : null;
  const { categories: restaurantCategories } = useRestaurantCategories();
  const menuRef = useRef<HTMLDivElement>(null), categoryBar = useRef<HTMLDivElement>(null);
  const sections = useRef(new Map<string, HTMLDivElement>());
  const [search, setSearch] = useState(''), [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const storePromotions = promotions.filter(offer => offer.restaurantId === restaurant.id);
  const promotedItems = new Set(storePromotions.flatMap(offer => offer.itemIds ?? []));
  const offerCategory = '__kapinda_offers__';
  const onOffer = (item: MenuItem) => appearsInOffersCategory(item, promotedItems);
  const hasOffers = storePromotions.length > 0 || restaurant.menu.some(onOffer);
  const categories = [...(hasOffers ? [offerCategory] : []), ...new Set(restaurant.menu.map(item => item.category?.trim() || ''))];
  const inCategory = (item: MenuItem, category: string) => category === offerCategory ? onOffer(item) : (item.category?.trim() || '') === category;
  const categoryLabel = (category: string) => category === offerCategory ? t("العروض", "Offers") : category ? menuCategoryLabel(category, restaurant, t) : t('أصناف أخرى', 'Other items');
  const lines = cart.filter(line => line.restaurantId === restaurant.id);
  const dishes = restaurant.menu.map(item => ({ ...item, name: localizedItemName(item, t('ar', 'en')), description: t(item.descriptionAr ?? item.description, item.descriptionEn ?? item.description) })).filter(item => `${item.name} ${item.nameAr || ''} ${item.nameEn || ''} ${item.description} ${item.category ? menuCategoryLabel(item.category, restaurant, t) : ''}`.toLowerCase().includes(search.toLowerCase()));
  const selectedItem = dishes.find(item => item.id === selectedItemId && item.active !== false);
  const visibleCategories = categories.filter(category =>
    (category === offerCategory && storePromotions.length > 0 && !search.trim())
    || dishes.some(item => inCategory(item, category)));
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!categoryBar.current) return;
      const threshold = categoryBar.current.getBoundingClientRect().bottom + 24;
      let current: string | null = null;
      for (const category of visibleCategories) {
        const section = sections.current.get(category);
        if (section && section.getBoundingClientRect().top <= threshold) current = category;
      }
      setSelectedCategory(current);
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update) };
    update(); window.addEventListener('scroll', scroll, { passive: true }); window.addEventListener('resize', scroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll)
    };
  }, [restaurant.id, visibleCategories.join('\u0000'), search]);
  useEffect(() => {
    const bar = categoryBar.current, button = bar?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!bar || !button) return;
    const a = bar.getBoundingClientRect(), b = button.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) bar.scrollBy({ left: b.left - a.left - (a.width - b.width) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [selectedCategory]);
  function jump(category: string | null) {
    const target = category === null ? menuRef.current : sections.current.get(category);
    if (!target) return;
    setSelectedCategory(category);
    const barHeight = categoryBar.current?.offsetHeight || 70;
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - barHeight - 24, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    target.focus({ preventScroll: true });
  }
  const jumped = useRef(false);
  useEffect(() => {
    if (openOffers && hasOffers && !jumped.current) {
      jumped.current = true;
      const frame = requestAnimationFrame(() => jump(offerCategory));
      return () => {
        cancelAnimationFrame(frame);
        jumped.current = false;
      };
    }
  }, [openOffers, hasOffers]);
  return <section className="page restaurant-page compact-restaurant">
    <button className="back-link" onClick={onBack}>← {t('كل المطاعم', 'All restaurants')}</button>
    <div className="restaurant-cover compact-citrus-cover">
      <div className="restaurant-cover-art"><RestaurantImage
        src={restaurant.details?.photoUrl}
        name={restaurant.name}
        fallback={foodEmoji(restaurant.category)}
      /></div>
      <div className="restaurant-cover-copy">
        <h1>{restaurant.name}</h1>
        <p className="compact-cuisine">{restaurantCategoryLabel(restaurant.category, restaurantCategories, t)}</p>
        <button
          type="button"
          className="compact-review-link"
          onClick={onReviews}
          aria-label={t('التقييمات وآراء العملاء', 'Ratings and reviews')}
        ><Icon name="star" size={18} /><strong>{restaurant.ratingCount ? restaurant.rating : t('جديد', 'New')}</strong><span>{restaurant.ratingCount ? `(${restaurant.ratingCount} ${t('تقييم', 'reviews')})` : t('التقييمات', 'Reviews')}</span><Icon name="chevron" size={15} /></button>
      </div>
      <button
        type="button"
        className="compact-favorite"
        aria-label={favorites.favorites.includes(restaurant.id) ? t('إزالة من المفضلة', 'Remove from favorites') : t('إضافة للمفضلة', 'Add to favorites')}
        aria-pressed={favorites.favorites.includes(restaurant.id)}
        disabled={favorites.busy}
        onClick={() => actorUid ? void favorites.toggle(restaurant.id) : onLogin()}
      ><Icon name="heart" size={24} /></button>
      {favorites.error && <p className="compact-favorite-error" role="alert">{favorites.error}</p>}
      <div className="compact-location"><Icon name="pin" size={22} /><div><p>{localizedRestaurantAddress(details, t('ar', 'en')) || t('لم تتم إضافة العنوان بعد.', 'Address has not been added yet.')}</p><p className="compact-hours">{restaurant.active === false && <strong className="restaurant-closed">{t("غير نشط", "Inactive")} · </strong>}{restaurant.active !== false && details?.openingTime && details?.closingTime && <strong className={restaurantIsOpen(details.openingTime, details.closingTime) ? "restaurant-open" : "restaurant-closed"}>{restaurantIsOpen(details.openingTime, details.closingTime) ? t("مفتوح الآن", "Open now") : t("مغلق الآن", "Closed now")} · </strong>}{restaurant.details?.openingTime && restaurant.details?.closingTime ? <>{t('يومياً', 'Daily')} · <time>{localizedClock(restaurant.details.openingTime, t)}</time> – <time>{localizedClock(restaurant.details.closingTime, t)}</time>{restaurant.details.closingTime < restaurant.details.openingTime && <span> {t('(اليوم التالي)', '(next day)')}</span>}</> : restaurant.details?.openingHours || t('لم تتم إضافة مواعيد العمل بعد.', 'Opening hours have not been added yet.')}</p></div>{mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer">{t('عرض الخريطة', 'View map')} ↗</a>}</div>
      <div className="restaurant-facts"><span><Icon name="clock" size={16} />{localizedDeliveryTime(restaurant.deliveryTime, t)}</span>{restaurant.details?.orderingTermsVerified !== false && <span>{t('الحد الأدنى', 'Minimum')} {money(restaurant.minimumOrder)}</span>}<span>{t('الدفع عند الاستلام', 'Cash on delivery')}</span></div>
    </div>
    <div className="menu-layout" ref={menuRef} tabIndex={-1}><div className="menu-content">
      <div className="section-heading"><div><h2>{t('قائمة الطعام', 'Our menu')}</h2><p className="muted">{restaurant.menu.length} {t('صنف على مزاجك', 'dishes to make your day')}</p></div><label className="search"><Icon name="search" size={21} /><input
        aria-label={t('البحث في المنيو', 'Search this menu')}
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder={t('نفسك في إيه؟', 'What sounds good?')}
      /></label></div>
      {openOffers && !hasOffers && <p className="muted" role="status">{t("لا توجد عروض نشطة حالياً", "There are no active offers right now.")}</p>}
      {categories.length > 0 && <div
        ref={categoryBar}
        className="restaurant-category-filter"
        role="group"
        aria-label={t('أقسام المنيو', 'Menu categories')}
      ><button type="button" aria-pressed={selectedCategory === null} onClick={() => jump(null)}>{t('الكل', 'All')}</button>{visibleCategories.map(category => <button key={category} type="button" aria-pressed={selectedCategory === category} onClick={() => jump(category)}>{category === offerCategory ? "% " : ""}{categoryLabel(category)}</button>)}</div>}
      {visibleCategories.map(category => {
const grouped = dishes.filter(item => inCategory(item, category)); return <div
          className={category === offerCategory ? "menu-scroll-section menu-offer-section" : "menu-scroll-section"}
          key={restaurant.id + '-' + category}
          tabIndex={-1}
          ref={element => { if (element) sections.current.set(category, element); else sections.current.delete(category) }}
        ><MenuCategory title={categoryLabel(category)} count={category === offerCategory
          ? grouped.length + storePromotions.filter(offer => !offer.itemIds?.length).length : grouped.length}>
          {category === offerCategory && !search.trim() && storePromotions.length > 0 && <div className="menu-promotion-list">
            {storePromotions.map((offer, index) => <article className="menu-promotion" key={offer.id ?? index}>
              <Icon name="gift" size={20} />
              <div><h3>{t(offer.titleAr, offer.titleEn)}</h3>
                {t(offer.descriptionAr, offer.descriptionEn).trim() && <p>{t(offer.descriptionAr, offer.descriptionEn)}</p>}
                {offer.itemIds?.length ? <small>{restaurant.menu.filter(item => item.active !== false && offer.itemIds?.includes(item.id))
                  .map(item => localizedItemName(item, t('ar', 'en'))).join(t('، ', ', '))}</small>
                  : <small>{t('كل الأصناف', 'All items')}</small>}
              </div>
            </article>)}
          </div>}
          <div className={category === offerCategory ? "dish-grid menu-offer-grid" : "dish-grid menu-modern-list"}>{grouped.map((item, index) => {
          const itemLines = lines.filter(line => line.menuItemId === item.id), quantity = itemLines.reduce((sum, line) => sum + line.quantity, 0);
          const customizable = !!item.options?.length;
          const hasSizes = item.options?.some(option => option.type === 'size');
          const basePrice = startingPrice(item);
          const displayPrice = effectivePrice(item, undefined, 0, basePrice);
          const discounted = displayPrice < basePrice;
          return <DishCard
            key={item.id}
            item={item}
            index={index}
            price={hasSizes ? t(`من ${money(displayPrice)}`, `From ${money(displayPrice)}`) : money(displayPrice)}
            originalPrice={discounted ? money(basePrice) : undefined}
            discount={discounted ? displayedDiscount(item, basePrice, displayPrice) : undefined}
            inactiveLabel={t('غير متاح', 'Unavailable')}
            onOpen={item.active !== false ? () => setSelectedItemId(item.id) : undefined}
          >
            {onAdd && item.active !== false && (quantity && !customizable ? <QuantityStepper
              quantity={quantity}
              name={item.name}
              t={t}
              onDecrease={() => onQuantity(itemLines[0].key || configurationKey(restaurant.id, item.id), -1)}
              onIncrease={() => onAdd(item)}
            /> : <button
              className="dish-add"
              onClick={() => customizable ? setSelectedItemId(item.id) : onAdd(item)}
              aria-label={`${customizable ? t("اختر", "Choose") : t("إضافة", "Add")} ${item.name}`}
            ><span className="dish-add-symbol" aria-hidden="true">+</span><span>{customizable ? t('اختار', 'Choose') : t('إضافة', 'Add')}{quantity ? ` (${quantity})` : ''}</span></button>)}
          </DishCard>;
        })}</div></MenuCategory></div>
})}
      {!dishes.length && <div className="empty"><h3>{t('لا توجد أصناف للعرض', 'No dishes to show yet')}</h3><p>{t('جرب البحث بكلمة تانية.', 'Try another search.')}</p></div>}
    </div></div>
    {selectedItem && <ProductDetails
      key={selectedItem.id}
      item={{ ...selectedItem, category: selectedItem.category ? menuCategoryLabel(selectedItem.category, restaurant, t) : selectedItem.category }}
      money={money}
      t={t}
      onClose={() => setSelectedItemId(null)}
      onAdd={onAdd && (selections => onAdd(selectedItem, selections))}
      restaurantId={restaurant.id}
      cartLines={lines.filter(line => line.menuItemId === selectedItem.id)}
      onQuantity={onQuantity}
    />}
  </section>;
}
