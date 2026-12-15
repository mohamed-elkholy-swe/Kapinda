import DescriptionFields from './DescriptionFields';
import Icon from './Icon';
import OfferFields, { readOffer } from './OfferFields';
import { readProductOptions } from './productOptions';
import ProductOptionsEditor from './ProductOptionsEditor';
import PhotoField from './PhotoField';
import MenuCategoryEditor from './MenuCategoryEditor';
import type { MenuItem, Restaurant } from './types';
import type { Translate } from './Orders';

export function readMenuItemFields(form: HTMLFormElement) {
  const data = new FormData(form);
  const value = (name: string) => String(data.get(name) ?? '').trim();
  return {
    nameAr: value('nameAr'),
    nameEn: value('nameEn'),
    descriptionAr: value('descriptionAr'),
    descriptionEn: value('descriptionEn'),
    price: Number(value('price')),
    options: readProductOptions(data),
    photoUrl: value('photoUrl'),
    category: value('category'),
    ...readOffer(data),
  };
}

export default function MenuItemFields({ item, restaurant, endpoint, onChanged, t }: {
  item: MenuItem | null; restaurant: Restaurant; endpoint: string; onChanged: () => Promise<void>; t: Translate;
}) {
  const legacy = item?.name || '';
  const arabic = /\p{Script=Arabic}/u.test(legacy);
  return <>
    <fieldset className="editor-section menu-item-details">
      <legend><Icon name="food" size={18} />{t('بيانات الصنف', 'Item details')}</legend>
      <div className="form-columns">
        <label>{t('اسم الصنف بالعربي', 'Item name in Arabic')}<input name="nameAr" dir="rtl" required maxLength={255}
          pattern={'.*\\p{Script=Arabic}.*'} defaultValue={item?.nameAr ?? (arabic ? legacy : '')} /></label>
        <label>{t('اسم الصنف بالإنجليزي', 'Item name in English')}<input name="nameEn" dir="ltr" required maxLength={255}
          pattern=".*[A-Za-z].*" defaultValue={item?.nameEn ?? (arabic ? '' : legacy)} /></label>
      </div>
      <div className="menu-item-pricing">
        <label>{t('السعر الأساسي بالجنيه', 'Base price (EGP)')}<input name="price" type="number" min="1" max="2147483647" step="1" required defaultValue={item?.price} /></label>
        <MenuCategoryEditor t={t} restaurant={restaurant} initialCategory={item?.category} endpoint={endpoint} onChanged={onChanged} />
      </div>
      <DescriptionFields value={item} t={t} />
      <PhotoField t={t} initialUrl={item?.photoUrl} />
    </fieldset>
    <fieldset className="editor-section">
      <legend><Icon name="settings" size={18} />{t('الأحجام والإضافات', 'Sizes and options')}</legend>
      <ProductOptionsEditor initial={item?.options} basePrice={item?.price} t={t} />
    </fieldset>
    <OfferFields item={item} t={t} />
  </>;
}
