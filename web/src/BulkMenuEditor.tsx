import { useState } from 'react';
import { api } from './api';
import type { Translate } from './Orders';
import type { Restaurant } from './types';
import MenuCategoryEditor from './MenuCategoryEditor';
import { menuCategoryDefinitions, resolveMenuCategory } from './menuCategories';

type Row = { name: string; price: string; category: string; description: string; photoUrl: string };
const emptyRow = (): Row => ({ name: '', price: '', category: '', description: '', photoUrl: '' });
function priceValue(value: string) {
  return Number(value.trim().replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))));
}

export default function BulkMenuEditor({ t, endpoint, onChanged, restaurant }: {
  t: Translate; endpoint: string; onChanged: () => Promise<void>; restaurant: Restaurant;
}) {
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const categories = menuCategoryDefinitions(restaurant);
  const pendingCategories = [...new Set(rows.map(row => row.category))]
    .filter(value => value && !categories.some(category => category.id === value));
  function update(index: number, key: keyof Row, value: string) {
    setRows(current => current.map((row, i) => i === index ? { ...row, [key]: value } : row));
    setMessage('');
  }
  function importPaste() {
    const lines = paste.trim().split(/\r?\n/).filter(line => line.trim());
    if (!lines.length) return;
    if (lines.some(line => { const count = line.split('\t').length; return count < 2 || count > 5; })) {
      setMessage(t('الصق من عمودين إلى خمسة أعمدة من جدول: الاسم، السعر، القسم، الوصف، رابط الصورة. بدون عناوين.', 'Paste two to five spreadsheet columns: name, price, category, description, photo URL. Exclude headers.'));
      return;
    }
    const imported = lines.map(line => {
      const [name = '', price = '', category = '', description = '', photoUrl = ''] = line.split('\t');
      return { name: name.trim(), price: price.trim(), category: category.trim(), description: description.trim(), photoUrl: photoUrl.trim() };
    });
    if (imported[0]?.name === 'الاسم' && imported[0].price === 'السعر بالجنيه') imported.shift();
    imported.forEach(row => { row.category = resolveMenuCategory(row.category, restaurant) ?? row.category; });
    setRows(current => [...current.filter(row => Object.values(row).some(value => value.trim())), ...imported]);
    setPaste(''); setMessage('');
  }
  async function save() {
    if (busy) return;
    if (!rows.length || rows.some(row => !row.name.trim() || !Number.isSafeInteger(priceValue(row.price)) || priceValue(row.price) < 1 || priceValue(row.price) > 2147483647 || row.category.trim().length > 100)) {
      setMessage(t('راجع الاسم والسعر في كل صف. السعر عدد صحيح موجب، واسم القسم لا يتجاوز 100 حرف.', 'Check the name and price in each row. Prices must be positive whole numbers and categories can have up to 100 characters.'));
      return;
    }
    setBusy(true); setMessage('');
    let saved = 0;
    try {
      const items = rows.map(row => ({ name: row.name.trim(), price: priceValue(row.price), category: row.category.trim(), description: row.description.trim(), photoUrl: row.photoUrl.trim() || null }));
      await api(`${endpoint}/menu/bulk`, { method: 'POST', body: JSON.stringify({ items }) }, true);
      saved = items.length;
      setRows([emptyRow()]);
      setMessage(t(`تم حفظ ${saved} صنف.`, `Saved ${saved} items.`));
    } catch (error) {
      setMessage(t(`تم حفظ ${saved} صنف. توقف الحفظ؛ راجع المنيو قبل إعادة المحاولة لتجنب التكرار. `, `Saved ${saved} items. Saving stopped; check the menu before retrying to avoid duplicates. `) + (error instanceof Error ? error.message : ''));
    } finally {
      try { if (saved) await onChanged(); }
      catch { setMessage(t('تم حفظ أصناف، لكن تعذر تحديث العرض. أعد تحميل الصفحة لمراجعة المنيو.', 'Items were saved, but the view could not refresh. Reload the page to review the menu.')); }
      setBusy(false);
    }
  }
  return <details className="panel bulk-menu-editor">
    <summary>{t('إضافة أصناف بالجملة', 'Add menu items in bulk')}</summary>
    <p className="muted">{t('انقل البيانات من صورة المنيو إلى الصفوف وراجع الأسعار. أضف سنجل ودبل وتربل كأصناف منفصلة حالياً.', 'Enter the menu photo’s details below and review prices. Add single, double and triple as separate items for now.')}</p>
    <fieldset disabled={busy}>
      <MenuCategoryEditor t={t} restaurant={restaurant} endpoint={endpoint} onChanged={onChanged} createOnly/>
      <label>{t('لصق من جدول (بدون صف العناوين)', 'Paste from a spreadsheet (without headers)')}
        <textarea value={paste} onChange={e => setPaste(e.target.value)} placeholder={t('الاسم ← السعر ← القسم ← الوصف ← رابط الصورة (أعمدة من Excel)', 'Name → Price → Category → Description → Photo URL (columns from Excel)')}/>
      </label>
      <button type="button" onClick={importPaste} disabled={!paste.trim()}>{t('إضافة للمعاينة', 'Add to preview')}</button>
      <div className="bulk-menu-scroll"><table><thead><tr>{[t('الاسم', 'Name'), t('السعر بالجنيه', 'Price (EGP)'), t('القسم', 'Category'), t('الوصف', 'Description'), t('رابط الصورة', 'Photo URL'), t('حذف', 'Remove')].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{(['name', 'price', 'category', 'description', 'photoUrl'] as const).map((key, column) => <td key={key}>{key === 'category' ? <select aria-label={`${t('القسم', 'Category')} ${index + 1}`} value={row.category} onChange={e => update(index, 'category', e.target.value)}><option value="">{t('بدون قسم', 'No category')}</option>{categories.map(category => <option key={category.id} value={category.id}>{t(category.nameAr, category.nameEn || category.nameAr)}</option>)}{pendingCategories.map(value => <option key={value} value={value}>{value}</option>)}</select> : <input aria-label={`${[t('الاسم', 'Name'), t('السعر', 'Price'), t('القسم', 'Category'), t('الوصف', 'Description'), t('رابط الصورة', 'Photo URL')][column]} ${index + 1}`} value={row[key]} inputMode={key === 'price' ? 'numeric' : undefined} onChange={e => update(index, key, e.target.value)}/>}</td>)}<td><button type="button" aria-label={`${t('حذف الصف', 'Remove row')} ${index + 1}`} onClick={() => setRows(current => current.filter((_, i) => i !== index))}>×</button></td></tr>)}</tbody>
      </table></div>
      <div className="button-row"><button type="button" onClick={() => setRows(current => [...current, emptyRow()])}>{t('إضافة صف', 'Add row')}</button><button type="button" className="primary" aria-busy={busy} disabled={busy || !rows.length} onClick={() => void save()}>{busy ? t('جاري الحفظ…', 'Saving…') : t(`حفظ ${rows.length} صنف`, `Save ${rows.length} items`)}</button></div>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </details>;
}
