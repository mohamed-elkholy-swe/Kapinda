import Icon from './Icon';
import RestaurantImage from './RestaurantImage';
import { storeAvailability } from './storeSort';
import type { RestaurantSummary } from './types';
import type { Translate } from './Orders';
import './item-offer-card.css';

export type ItemOffer = {
  itemId: string;
  restaurantId: string;
  itemNameAr: string;
  itemNameEn: string;
  discountPercent: number | null;
  discountAmount: number | null;
  regularPrice: number;
  discountedPrice: number | null;
  photoUrl?: string | null;
};

export default function ItemOfferCard({ items, restaurant, t, now, onOpen }: {
  items: ItemOffer[];
  restaurant: RestaurantSummary;
  t: Translate;
  now: Date;
  onOpen: () => void;
}) {
  const count = items.length;
  const first = items[0];
  const spotlight = count === 1;
  const sharedDiscount = first.discountPercent != null &&
    items.every(item => item.discountPercent === first.discountPercent) ? first.discountPercent : null;
  const locale = t('ar-EG', 'en-EG');
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 });
  const discount = (value: number) => percent.format(value / 100);
  const saving = (item: ItemOffer) => item.discountPercent != null
    ? t(`خصم ${discount(item.discountPercent)}`, `${discount(item.discountPercent)} off`)
    : item.discountAmount ? t(`وفر ${price.format(item.discountAmount)}`, `Save ${price.format(item.discountAmount)}`) : '';
  const itemName = (item: ItemOffer) => t(item.itemNameAr, item.itemNameEn);
  const availability = storeAvailability(restaurant, now);
  const headline = spotlight ? itemName(first) : sharedDiscount != null
    ? t(`خصم ${discount(sharedDiscount)} على ${number.format(count)} أصناف`, `${discount(sharedDiscount)} off ${number.format(count)} items`)
    : t(`${number.format(count)} أصناف عليها عروض`, `${number.format(count)} items on offer`);

  return <article className={`home-offer item-deal-card ${spotlight ? 'item-deal-spotlight' : 'item-deal-group'}`}>
    <div className="item-deal-store">
      {restaurant.photoUrl && <span className="item-deal-logo"><RestaurantImage src={restaurant.photoUrl} name="" /></span>}
      <bdi>{t(restaurant.nameAr || restaurant.name, restaurant.nameEn || restaurant.name)}</bdi>
    </div>
    {spotlight && first.photoUrl && <div className="item-deal-photo"><RestaurantImage src={first.photoUrl} name="" /></div>}
    <h3><bdi>{headline}</bdi></h3>
    {spotlight ? <div className="item-deal-spotlight-prices">
      {saving(first) && <strong className="item-deal-saving">{saving(first)}</strong>}
      {first.discountedPrice != null && first.discountedPrice < first.regularPrice && <>
        <del>{price.format(first.regularPrice)}</del>
        <strong>{price.format(first.discountedPrice)}</strong>
      </>}
    </div> : <ul className="item-deal-previews">
      {items.slice(0, 3).map(item => <li key={item.itemId}>
        <bdi>{itemName(item)}</bdi>
        {saving(item) && <strong className="item-deal-saving">{saving(item)}</strong>}
      </li>)}
    </ul>}
    <div className="item-deal-footer">
      <button type="button" className="item-deal-link" onClick={onOpen}>
        {spotlight ? t('عرض الخصم', 'View offer') : t(`عرض كل العروض (${number.format(count)})`, `View all ${number.format(count)} offers`)}
        <Icon name="chevron" size={16} />
      </button>
      {availability !== 'open' && <small>{availability === 'inactive' ? t('غير متاح', 'Unavailable') : t('مغلق الآن', 'Closed now')}</small>}
    </div>
  </article>;
}
