import DescriptionFields from './DescriptionFields';
import PhotoField from './PhotoField';
import RestaurantCategoryField from './RestaurantCategoryField';
import RestaurantLocationField from './RestaurantLocationField';
import type { Translate } from './Orders';
import type { Restaurant } from './types';

export function readRestaurantDetails(form: HTMLFormElement) {
  const data = new FormData(form);
  const value = (name: string) => String(data.get(name) ?? '').trim();
  return {
    nameAr: value('nameAr'),
    nameEn: value('nameEn'),
    category: value('category'),
    additionalCategories: data.getAll('additionalCategories').map(String).filter(id => id !== value('category')),
    descriptionAr: value('descriptionAr'),
    descriptionEn: value('descriptionEn'),
    deliveryTime: value('deliveryTime'),
    minimumOrder: Number(value('minimumOrder')),
    storeType: data.get('storeType'),
    priority: data.has('priority') ? Number(value('priority')) : null,
    addressAr: value('addressAr'),
    addressEn: value('addressEn'),
    mapsUrl: value('mapsUrl'),
    latitude: value('latitude') ? Number(value('latitude')) : null,
    longitude: value('longitude') ? Number(value('longitude')) : null,
    openingTime: value('openingTime'),
    closingTime: value('closingTime'),
    photoUrl: value('photoUrl'),
  };
}

export default function RestaurantDetailsFields({ restaurant, t, allowCreateCategory, admin = false }: {
  restaurant?: Restaurant | null;
  t: Translate;
  allowCreateCategory: boolean;
  admin?: boolean;
}) {
  const details = restaurant?.details;
  const legacy = restaurant?.name ?? '';
  const legacyArabic = /\p{Script=Arabic}/u.test(legacy);

  return <>
    <div className="form-columns">
      <label>{t('اسم المطعم بالعربي', 'Restaurant name in Arabic')}<input
        name="nameAr" dir="rtl" lang="ar" required maxLength={255} pattern={'.*\\p{Script=Arabic}.*'}
        defaultValue={details?.nameAr ?? (legacyArabic ? legacy : '')}
      /></label>
      <label>{t('اسم المطعم بالإنجليزي', 'Restaurant name in English')}<input
        name="nameEn" dir="ltr" lang="en" required maxLength={255} pattern=".*[A-Za-z].*"
        defaultValue={details?.nameEn ?? (legacyArabic ? '' : legacy)}
      /></label>
    </div>
    <DescriptionFields value={details} t={t} />
    {admin && <div className="form-columns">
      <label>{t('نوع المتجر', 'Store type')}<select name="storeType" defaultValue={details?.storeType || 'food'}>
        <option value="food">{t('مطاعم', 'Food')}</option>
        <option value="groceries">{t('بقالة', 'Groceries')}</option>
        <option value="pharmacy">{t('صيدلية', 'Pharmacy')}</option>
      </select></label>
      <label>{t('أولوية العرض', 'Store priority')}<select name="priority" defaultValue={details?.priority ?? 3}>
        {[1, 2, 3, 4, 5].map(priority => <option key={priority} value={priority}>{priority}</option>)}
      </select><small>{t('الأولوية ١ تظهر أولاً في الترتيب المقترح.', 'Priority 1 appears first in Recommended sorting.')}</small></label>
    </div>}
    <RestaurantCategoryField t={t} initialCategory={restaurant?.category} initialAdditionalCategories={restaurant?.additionalCategories} allowCreate={allowCreateCategory} />
    <div className="form-columns">
      <label>{t('وقت التوصيل المتوقع', 'Estimated delivery')}<input
        name="deliveryTime" required placeholder="25-35" defaultValue={restaurant?.deliveryTime ?? ''}
      /></label>
      <label>{t('الحد الأدنى للطلب بالجنيه', 'Minimum order (EGP)')}<input
        name="minimumOrder" type="number" min="0" step="1" required defaultValue={restaurant?.minimumOrder ?? ''}
      /></label>
    </div>
    <RestaurantLocationField t={t} details={details} />
    <div className="form-columns">
      <label>{t('وقت الفتح', 'Opening time')}<input
        type="time" name="openingTime" required defaultValue={details?.openingTime ?? ''}
      /></label>
      <label>{t('وقت الإغلاق', 'Closing time')}<input
        type="time" name="closingTime" required defaultValue={details?.closingTime ?? ''}
      /></label>
    </div>
    <PhotoField t={t} initialUrl={details?.photoUrl} required />
  </>;
}
