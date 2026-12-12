import type { Translate } from './Orders';

export default function DescriptionFields({ value, t }: {
  value?: { description?: string | null; descriptionAr?: string | null; descriptionEn?: string | null } | null;
  t: Translate;
}) {
  const legacy = value?.description ?? '';
  const arabic = /\p{Script=Arabic}/u.test(legacy);
  return <fieldset className="editor-section description-fields">
    <legend>{t('الوصف (اختياري)', 'Description (optional)')}</legend>
    <small>{t('اكتب الوصف باللغتين أو اترك الحقلين فارغين.', 'Fill in both languages or leave both blank.')}</small>
    <div className="form-columns">
      <label>{t('الوصف بالعربي', 'Arabic description')}<textarea name="descriptionAr" lang="ar" dir="rtl"
        maxLength={1000} defaultValue={value?.descriptionAr ?? (arabic ? legacy : '')} /></label>
      <label>{t('الوصف بالإنجليزي', 'English description')}<textarea name="descriptionEn" lang="en" dir="ltr"
        maxLength={1000} defaultValue={value?.descriptionEn ?? (arabic ? '' : legacy)} /></label>
    </div>
  </fieldset>;
}
