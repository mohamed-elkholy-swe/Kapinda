import EditorButton from './EditorButton';
import { useState } from 'react';
import { api } from './api';
import useRestaurantCategories from './useRestaurantCategories';
import { findRestaurantCategory, type RestaurantCategory } from './restaurantCategories';
import type { Translate } from './Orders';

export default function RestaurantCategoryField({ t, initialCategory = '', initialAdditionalCategories = [], allowCreate = true }: { t: Translate; initialCategory?: string; initialAdditionalCategories?: string[]; allowCreate?: boolean }) {
  const { categories, setCategories, loading, error, reload } = useRestaurantCategories();
  const [selected, setSelected] = useState(() => [initialCategory, ...initialAdditionalCategories].filter(Boolean));
  const selectedIds = [...new Set(selected.map(value => findRestaurantCategory(value, categories)?.id ?? value))];
  const [adding, setAdding] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  async function add() {
    if (!nameAr.trim() || !nameEn.trim() || busy) return;
    setBusy(true); setSaveError('');
    try {
      const result = await api<RestaurantCategory>('/admin/restaurant-categories', {
        method: 'POST',
        body: JSON.stringify({ nameAr: nameAr.trim(), nameEn: nameEn.trim(), iconUrl: iconUrl.trim() || null })
      }, true);
      setCategories(current => [...current.filter(c => c.id !== result.id), result]);
      setSelected(current => [...new Set([...current, result.id])]);
      setNameAr(''); setNameEn(''); setIconUrl(''); setAdding(false);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t('تعذر حفظ التصنيف', 'Could not save category'));
    }
    finally { setBusy(false); }
  }
  return <div className="restaurant-category-field">
    <input type="hidden" name="category" value={selectedIds[0] ?? ''} />
    {selectedIds.slice(1).map(id => <input key={id} type="hidden" name="additionalCategories" value={id} />)}
    <details className="restaurant-category-picker">
      <summary>
        {t('تصنيفات المطعم', 'Restaurant categories')}
        <span>{loading ? t('جارٍ التحميل', 'Loading') : selectedIds.length
          ? selectedIds.length + ' ' + t('محدد', 'selected') : t('اختر التصنيفات', 'Choose categories')}</span>
      </summary>
      <fieldset className="new-restaurant-category additional-restaurant-categories"
        aria-label={t('تصنيفات المطعم', 'Restaurant categories')}>
        {categories.map((category, index) => <label key={category.id}>
          <input type="checkbox" checked={selectedIds.includes(category.id)}
            required={index === 0 && !selectedIds.length}
            onInvalid={event => event.currentTarget.closest('details')?.setAttribute('open', '')}
            onChange={event => setSelected(event.target.checked
              ? [...selectedIds, category.id] : selectedIds.filter(id => id !== category.id))} />
          {t(category.nameAr, category.nameEn || category.nameAr)}
        </label>)}
      </fieldset>
    </details>
    {error && <p role="alert">{t('تعذر تحميل التصنيفات. أعد المحاولة قبل حفظ المطعم.', 'Could not load categories. Retry before saving the restaurant.')} <EditorButton icon="arrow" label={t('إعادة المحاولة', 'Retry')} onClick={() => void reload()} /></p>}
    {allowCreate && <EditorButton icon={adding ? "close" : "plus"} label={adding ? t('إلغاء إضافة التصنيف', 'Cancel new category') : t('إضافة تصنيف جديد', 'Add a new category')} disabled={loading || error || busy}
      aria-expanded={adding}
      onClick={() => setAdding(value => !value)}
     />}
    {adding && <fieldset disabled={busy} className="new-restaurant-category">
      <legend>{t('تصنيف جديد', 'New category')}</legend>
      <label>{t('الاسم بالعربية (مطلوب)', 'Arabic name (required)')}<input value={nameAr} maxLength={100} dir="rtl" onChange={event => setNameAr(event.target.value)} /></label>
      <label>{t('الاسم بالإنجليزية (مطلوب)', 'English name (required)')}<input value={nameEn} maxLength={100} dir="ltr" onChange={event => setNameEn(event.target.value)} /></label>
      <label>{t('رابط الأيقونة (اختياري)', 'Icon URL (optional)')}<input type="url" value={iconUrl} maxLength={2048} dir="ltr" onChange={event => setIconUrl(event.target.value)} /></label>
      <EditorButton icon="save" label={busy ? t('جاري الحفظ…', 'Saving…') : t('حفظ التصنيف واختياره', 'Save and select category')} disabled={busy || !nameAr.trim() || !nameEn.trim()} onClick={() => void add()} />
    </fieldset>}
    {saveError && <p className="alert" role="alert">{saveError}</p>}
  </div>;
}
