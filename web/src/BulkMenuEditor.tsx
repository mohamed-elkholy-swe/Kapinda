import Icon from './Icon';
import EditorButton from './EditorButton';
import { useState } from 'react';
import { api } from './api';
import type { Translate } from './Orders';
import type { Restaurant } from './types';
import MenuCategoryEditor from './MenuCategoryEditor';
import { menuCategoryDefinitions, resolveMenuCategory } from './menuCategories';

const columns = ['nameAr', 'nameEn', 'price', 'category', 'photoUrl'] as const;
type Row = Record<(typeof columns)[number], string>;
const emptyRow = (): Row => ({ nameAr: '', nameEn: '', price: '', category: '', photoUrl: '' });

function priceValue(value: string) {
  return Number(value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)));
}

function validPhotoUrl(value: string) {
  try { return new URL(value).protocol === 'https:' && /^https:\/\//i.test(value); }
  catch { return false; }
}

export default function BulkMenuEditor({ t, endpoint, onChanged, restaurant }: {
  t: Translate; endpoint: string; onChanged: () => Promise<void>; restaurant: Restaurant;
}) {
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const categories = menuCategoryDefinitions(restaurant);
  const labels: Row = {
    nameAr: t('الاسم بالعربي', 'Arabic name'),
    nameEn: t('الاسم بالإنجليزي', 'English name'),
    price: t('السعر بالجنيه', 'Price (EGP)'),
    category: t('القسم', 'Menu category'),
    photoUrl: t('رابط الصورة (اختياري)', 'Photo URL (optional)'),
  };

  function update(index: number, key: keyof Row, value: string) {
    setRows(current => current.map((row, i) => i === index ? { ...row, [key]: value } : row));
    setFeedback(undefined);
  }

  function importPaste() {
    const lines = paste.split(/\r?\n/).filter(line => line.trim());
    if (!lines.length) return;
    const cells = lines.map(line => line.split('\t').map(value => value.trim()));
    const invalid = cells.findIndex(row => row.length !== columns.length && row.length !== columns.length - 1);
    if (invalid >= 0) {
      setFeedback({ text: t('ألصق الأعمدة الأربعة المطلوبة بالترتيب المعروض. رابط الصورة في العمود الخامس اختياري.', 'Paste the four required columns in the displayed order. The fifth photo URL column is optional.'), error: true });
      return;
    }
    const imported = cells.map(([nameAr, nameEn, price, category, photoUrl = '']) => ({
      nameAr, nameEn, price, category: resolveMenuCategory(category, restaurant) ?? category, photoUrl,
    }));
    setRows(current => [...current.filter(row => Object.values(row).some(value => value.trim())), ...imported]);
    setPaste('');
    setFeedback(undefined);
  }

  async function save() {
    if (busy || !rows.length) return;
    const items = [];
    for (const [index, row] of rows.entries()) {
      const nameAr = row.nameAr.trim(), nameEn = row.nameEn.trim();
      const price = priceValue(row.price);
      const category = resolveMenuCategory(row.category, restaurant);
      const photoUrl = row.photoUrl.trim();
      const error = !/\p{Script=Arabic}/u.test(nameAr) || nameAr.length > 255
        ? t('أدخل اسمًا بالعربي حتى ٢٥٥ حرفًا.', 'Enter an Arabic name up to 255 characters.')
        : !/[a-z]/i.test(nameEn) || nameEn.length > 255
          ? t('أدخل اسمًا بالإنجليزي حتى ٢٥٥ حرفًا.', 'Enter an English name up to 255 characters.')
          : !Number.isInteger(price) || price < 1 || price > 2147483647
            ? t('أدخل سعرًا صحيحًا موجبًا.', 'Enter a positive whole-number price.')
            : !category
              ? t('اختر قسم منيو موجود أو أنشئه أولًا.', 'Choose an existing menu category or create it first.')
              : photoUrl && (!validPhotoUrl(photoUrl) || photoUrl.length > 2000)
                ? t('أدخل رابط صورة HTTPS صحيحًا.', 'Enter a valid HTTPS photo URL.')
                : '';
      if (error) {
        setFeedback({ text: t('الصف ', 'Row ') + (index + 1) + ' — ' + error, error: true });
        return;
      }
      items.push({ nameAr, nameEn, price, category, photoUrl: photoUrl || null });
    }
    setBusy(true);
    setFeedback(undefined);
    try {
      await api(`${endpoint}/menu/bulk`, { method: 'POST', body: JSON.stringify({ items }) }, true);
      setRows([emptyRow()]);
      setFeedback({ text: t('عدد الأصناف المحفوظة ', 'Items saved: ') + items.length });
      try { await onChanged(); }
      catch {
        setFeedback({ text: t('تم حفظ الأصناف. حدّث الصفحة لعرض المنيو.', 'Items were saved. Reload the page to see the updated menu.'), error: true });
      }
    } catch (error) {
      setFeedback({
        text: error instanceof Error ? error.message : t('تعذر حفظ الأصناف.', 'Could not save the items.'),
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return <details className="panel bulk-menu-editor">
    <summary><Icon name="clipboard" size={19} />{t('إضافة أصناف بالجملة', 'Add menu items in bulk')}</summary>
    <fieldset disabled={busy} className="bulk-menu-fields">
      <MenuCategoryEditor t={t} restaurant={restaurant} endpoint={endpoint} onChanged={onChanged} createOnly />
      <div className="bulk-menu-paste">
        <label>{t('الصق من جدول بدون عناوين', 'Paste from a spreadsheet without headers')}
          <small>{columns.map(key => labels[key]).join(' · ')}</small>
          <textarea value={paste} onChange={e => setPaste(e.target.value)} />
        </label>
        <EditorButton icon="clipboard" label={t('إضافة للمعاينة', 'Add to preview')} onClick={importPaste} disabled={!paste.trim()} />
      </div>
      <div className="bulk-menu-scroll"><table>
        <thead><tr>{columns.map(key => <th key={key} scope="col">{labels[key]}{key !== 'photoUrl' && ' *'}</th>)}<th scope="col">{t('حذف', 'Remove')}</th></tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{columns.map(key => {
          const label = labels[key] + ' ' + (index + 1);
          return <td key={key}>{key === 'category' ? <select required aria-label={label}
            value={resolveMenuCategory(row.category, restaurant) ?? row.category}
            onChange={e => update(index, key, e.target.value)}>
            <option value="">{t('اختر قسمًا', 'Choose a category')}</option>
            {row.category && !resolveMenuCategory(row.category, restaurant) &&
              <option value={row.category} disabled>{t('قسم غير موجود', 'Unknown category')} — {row.category}</option>}
            {categories.map(category => <option key={category.id} value={category.id}>{t(category.nameAr, category.nameEn || category.nameAr)}</option>)}
          </select> : <input required={key !== 'photoUrl'} aria-label={label}
            dir={key === 'nameAr' ? 'rtl' : 'ltr'}
            type={key === 'photoUrl' ? 'url' : 'text'}
            inputMode={key === 'price' ? 'numeric' : undefined}
            value={row[key]} onChange={e => update(index, key, e.target.value)} />}</td>;
        })}<td><EditorButton icon="trash" label={t('حذف الصف ', 'Remove row ') + (index + 1)}
          onClick={() => setRows(current => current.filter((_, i) => i !== index))} /></td></tr>)}</tbody>
      </table></div>
      <div className="button-row">
        <EditorButton icon="plus" label={t('إضافة صف', 'Add row')} onClick={() => setRows(current => [...current, emptyRow()])} />
        <EditorButton icon="save" className="primary" aria-busy={busy} disabled={busy || !rows.length}
          label={t('حفظ الأصناف', 'Save items')} onClick={() => void save()} />
      </div>
    </fieldset>
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'alert' : undefined}>{feedback.text}</p>}
  </details>;
}
