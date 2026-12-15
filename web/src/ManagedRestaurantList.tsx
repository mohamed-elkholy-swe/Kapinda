import { useState, type ReactNode } from 'react';
import ActivationControl from './ActivationControl';
import Icon from './Icon';
import RestaurantImage from './RestaurantImage';
import { findRestaurantCategory, type RestaurantCategory } from './restaurantCategories';
import type { Translate } from './Orders';
import type { Restaurant } from './types';
import { foodEmoji } from './visuals';
import './managed-restaurants.css';

export default function ManagedRestaurantList({
  restaurants, categories, t, money, endpoint, loaded, busy, showPriority = false,
  onChanged, renderActions,
}: {
  restaurants: Restaurant[];
  categories: RestaurantCategory[];
  t: Translate;
  money: (value: number) => string;
  endpoint: string;
  loaded: boolean;
  busy: boolean;
  showPriority?: boolean;
  onChanged: () => Promise<void>;
  renderActions: (restaurant: Restaurant) => ReactNode;
}) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const matches = restaurants.map(restaurant => ({
    restaurant,
    assigned: [restaurant.category, ...(restaurant.additionalCategories ?? [])].map(id =>
      findRestaurantCategory(id, categories) ?? { nameAr: id, nameEn: id }),
  })).filter(({ restaurant, assigned }) =>
    [restaurant.name, restaurant.details?.nameAr, restaurant.details?.nameEn, ...assigned.flatMap(category => [category.nameAr, category.nameEn])]
      .some(value => value?.toLowerCase().includes(query)));

  return <>
    <div className="managed-list-toolbar">
      <label className="managed-list-search">
        <Icon name="search" size={20} />
        <input type="search" value={search} onChange={event => setSearch(event.target.value)}
          aria-label={t('البحث عن مطعم', 'Search restaurants')}
          placeholder={t('ابحث باسم المطعم أو القسم', 'Search by restaurant or category')} />
      </label>
      {loaded && <span className="muted">{matches.length} {t('مطعم', 'restaurants')}</span>}
    </div>
    <div className="admin-restaurant-grid">
      {matches.map(({ restaurant, assigned }) => {
        const name = t(restaurant.details?.nameAr || restaurant.name, restaurant.details?.nameEn || restaurant.name);
        return <article className="managed-restaurant managed-list-card" key={restaurant.id}>
          <div className="managed-list-card-header">
            <div className="managed-list-photo"><RestaurantImage src={restaurant.details?.photoUrl}
              name={name} fallback={foodEmoji(restaurant.category)} /></div>
            <div className="managed-list-identity">
              <h3><bdi>{name}</bdi></h3>
              <span className="muted">{assigned.map(category => t(category.nameAr, category.nameEn || category.nameAr)).join(t('، ', ', '))}</span>
            </div>
          </div>
          <ActivationControl iconOnly active={restaurant.active} name={name}
            endpoint={`${endpoint}/${restaurant.id}`} t={t} disabled={busy} onChanged={onChanged} />
          <div className="managed-list-meta muted">
            <span>{restaurant.menu.length} {t('أصناف', 'menu items')}</span>
            {restaurant.deliveryTime && <span>{restaurant.deliveryTime}</span>}
            {showPriority && <span>{t('الأولوية', 'Priority')} {restaurant.details?.priority ?? 3}</span>}
          </div>
          <div className="managed-list-minimum">
            <span className="muted">{t('الحد الأدنى للطلب', 'Minimum order')}</span>
            <strong>{money(restaurant.minimumOrder)}</strong>
          </div>
          <div className="managed-list-actions">{renderActions(restaurant)}</div>
        </article>;
      })}
    </div>
    {loaded && !matches.length && <div className="empty">
      {query ? t('لا توجد مطاعم تطابق البحث.', 'No restaurants match your search.') :
        t('لا توجد مطاعم لعرضها.', 'No restaurants to display.')}
    </div>}
  </>;
}
