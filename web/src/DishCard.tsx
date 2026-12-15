import type { ReactNode } from 'react';
import RestaurantImage from './RestaurantImage';
import type { MenuItem } from './types';

export default function DishCard({ item, index, fallback, price, originalPrice, discount, onOpen, children, inactiveLabel }: {
  item: MenuItem;
  index: number;
  fallback?: string;
  price: string; originalPrice?: string; discount?: number;
  children: ReactNode;
  inactiveLabel?: string;
  onOpen?: () => void;
}) {
  const photoUrl = item.photoUrl?.trim();
  return <article className={`dish-card${item.active === false ? ' dish-card-inactive' : ''}`}>
    {onOpen && <button type="button" className="dish-detail-trigger" aria-label={item.name} aria-haspopup="dialog" onClick={onOpen} />}
    {(photoUrl || fallback) && <div className={`dish-art dish-art-${index % 3}`}>
      <RestaurantImage src={photoUrl} name={item.name} fallback={fallback} />
    </div>}
    <div className="dish-copy">
      <h3>{item.name}</h3>
      {item.active === false && inactiveLabel && <span className="activation-status is-inactive">{inactiveLabel}</span>}
      {item.description && <p>{item.description}</p>}
      <div className="dish-footer"><div className="offer-product-price">{originalPrice && <><del>{originalPrice}</del><span className="product-offer-badge">−{discount}%</span></>}<strong>{price}</strong></div>{children}</div>
    </div>
  </article>;
}
