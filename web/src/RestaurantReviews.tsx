import { useState } from 'react';
import RestaurantFeedback from './RestaurantFeedback';
import RestaurantRating from './RestaurantRating';
import type { Account, Restaurant } from './types';
import type { Translate } from './Orders';
export default function RestaurantReviews({ restaurant, account, actorUid, t, onBack, onLogin, onRated }: {
  restaurant: Restaurant; account: Account | null; actorUid?: string; t: Translate; onBack: () => void; onLogin: () => void; onRated: () => Promise<void>;
}) {
  const [revision, setRevision] = useState(0);
  return <section className="page compact-restaurant reviews-page"><button className="back-link" onClick={onBack}>← {t('الرجوع للمطعم', 'Back to restaurant')}</button><h1>{t('التقييمات وآراء العملاء', 'Ratings & reviews')}</h1><p>{restaurant.name}</p><span className="compact-rating-badge">★ {restaurant.ratingCount ? `${restaurant.rating} / 5 · ${restaurant.ratingCount} ${t('تقييم', 'ratings')}` : t('لا توجد تقييمات بعد', 'No ratings yet')}</span><section className="compact-feedback"><RestaurantFeedback key={`${restaurant.id}:${revision}`} restaurantId={restaurant.id} t={t} /><details className="compact-write-feedback"><summary>{t('تقييمك', 'Your review')}</summary><RestaurantRating
    key={`${restaurant.id}:${actorUid || 'guest'}:${account?.uid}:${account?.role}`}
    restaurant={restaurant}
    account={account}
    t={t}
    onLogin={onLogin}
    onRated={async () => {
      setRevision(value => value + 1);
      await onRated()
    }}
  /></details></section></section>;
}
