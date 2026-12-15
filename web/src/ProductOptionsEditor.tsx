import EditorButton from './EditorButton';
import { useEffect, useRef, useState } from 'react';
import type { ProductOption } from './types';
import type { Translate } from './Orders';

const id = () => crypto.randomUUID();
export default function ProductOptionsEditor({ initial = [], basePrice, t }: { initial?: ProductOption[]; basePrice?: number; t: Translate }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = field.current?.form;
    const reset = () => setOptions([]);
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset)
  }, []);
  const [options, setOptions] = useState<ProductOption[]>(() => {
    if (!basePrice || initial.some(option => option.type === 'size')
        || initial.filter(option => option.type === 'single').length !== 1) return initial;
    return initial.map(option => option.type !== 'single' ? option : {
      ...option, type: 'size',
      choices: option.choices.map(choice => ({
        ...choice, priceDelta: 0, sizePrice: basePrice + choice.priceDelta,
      })),
    });
  });
  const update = (index: number, value: Partial<ProductOption>) => setOptions(rows => rows.map((row, i) => i === index ? { ...row, ...value } : row));
  return <section className="product-options-editor"><h3>{t('اختيارات المنتج', 'Product options')}</h3><p className="muted">{t('سعر الاختيار الواحد يحل محل السعر الأساسي. أسعار الاختيارات المتعددة تضاف إلى سعر الصنف.', 'A single choice replaces the base price. Multiple choices add their prices to the item price.')}</p>
    <input ref={field} type="hidden" name="productOptions" value={JSON.stringify(options)} />
    {options.map((option, index) => <fieldset className="option-editor-group" key={option.id}><legend>{t('اختيار', 'Option')} {index + 1}</legend>
      <div className="form-columns"><label>{t('الاسم بالعربي', 'Arabic name')}<input value={option.nameAr} required maxLength={100} onChange={e => update(index, { nameAr: e.target.value })} /></label><label>{t('الاسم بالإنجليزي', 'English name')}<input value={option.nameEn} required maxLength={100} onChange={e => update(index, { nameEn: e.target.value })} /></label></div>
      <label>{t('نوع الاختيار', 'Input type')}<select
        value={option.type}
        onChange={e => {
          const type = e.target.value as ProductOption['type'];
          const base = field.current?.form?.elements.namedItem('price');
          const basePrice = base instanceof HTMLInputElement ? base.valueAsNumber : NaN;
          const choices = option.choices.length ? option.choices : [{ id: id(), nameAr: '', nameEn: '', priceDelta: 0 }];
          update(index, {
            type, required: option.required, minChoices: 0, maxChoices: type === 'text' ? 0 : 1,
            choices: type === 'text' ? [] : choices.map(choice => ({
              ...choice,
              priceDelta: type === 'size' ? 0 : choice.priceDelta,
              sizePrice: type === 'size' && basePrice > 0 ? basePrice + choice.priceDelta : null,
            })),
          });
        }}
      ><option value="size" disabled={options.some((other, i) => i !== index && other.type === 'size')}>{t('اختيار واحد (السعر الكامل)', 'Select one (full item price)')}</option>
        {option.type === 'single' && <option value="single" disabled>{t('إضافة قديمة (اختيار واحد)', 'Legacy single extra')}</option>}
        <option value="multiple">{t('اختيارات متعددة (أسعار إضافية)', 'Select multiple (add-on prices)')}</option><option value="text">{t('نص يكتبه العميل', 'Customer text')}</option></select></label>
      <label className="option-checkbox"><input type="checkbox" checked={option.required} onChange={e => update(index, { required: e.target.checked })} />{t('مطلوب', 'Required')}</label>
      {option.type === 'multiple' && <div className="form-columns"><label>{t('أقل عدد', 'Minimum selections')}<input
        type="number"
        min={0}
        max={option.choices.length}
        required
        value={option.minChoices}
        onChange={e => update(index, { minChoices: Number(e.target.value) })}
      /></label><label>{t('أقصى عدد', 'Maximum selections')}<input
        type="number"
        min={Math.max(1, option.minChoices)}
        max={option.choices.length}
        required
        value={option.maxChoices}
        onChange={e => update(index, { maxChoices: Number(e.target.value) })}
      /></label></div>}
      {option.type !== 'text' && <>{option.choices.map((choice, c) => <div className="option-choice-editor" key={choice.id}><label>{t('القيمة بالعربي', 'Arabic choice')}<input
        value={choice.nameAr}
        maxLength={100}
        required
        onChange={e => update(index, { choices: option.choices.map((v, i) => i === c ? { ...v, nameAr: e.target.value } : v) })}
      /></label><label>{t('القيمة بالإنجليزي', 'English choice')}<input
        value={choice.nameEn}
        maxLength={100}
        required
        onChange={e => update(index, { choices: option.choices.map((v, i) => i === c ? { ...v, nameEn: e.target.value } : v) })}
      /></label><label>{option.type === 'size' ? t('السعر الكامل للصنف (ج.م)', 'Full item price (EGP)') : t('السعر الإضافي (ج.م)', 'Add-on price (EGP)')}<input
        type="number"
        min={option.type === 'size' ? 1 : 0}
        max={100000}
        step={1}
        required
        value={option.type === 'size' ? choice.sizePrice ?? '' : choice.priceDelta}
        onChange={e => update(index, { choices: option.choices.map((v, i) => i === c ? { ...v, ...(option.type === 'size'
          ? { sizePrice: e.target.value ? e.target.valueAsNumber : null }
          : { priceDelta: Number(e.target.value) }) } : v) })}
      /></label><EditorButton icon="trash" label={t('حذف القيمة', 'Remove choice')} disabled={option.choices.length <= 1}
        onClick={() => update(index, { choices: option.choices.filter((_, i) => i !== c), maxChoices: Math.min(option.maxChoices, option.choices.length - 1), minChoices: Math.min(option.minChoices, option.choices.length - 1) })}
       /></div>)}<EditorButton icon="plus" label={t('إضافة قيمة', 'Add choice')} disabled={option.choices.length >= 30}
        onClick={() => update(index, { choices: [...option.choices, { id: id(), nameAr: '', nameEn: '', priceDelta: 0 }] })}
       /></>}
      <EditorButton icon="trash" className="danger" label={t('حذف الاختيار', 'Remove option')}
        onClick={() => setOptions(rows => rows.filter((_, i) => i !== index))} />
    </fieldset>)}
    <EditorButton icon="plus" label={t('إضافة اختيار', 'Add option')} disabled={options.length >= 20}
      onClick={() => setOptions(rows => [...rows, { id: id(), nameAr: '', nameEn: '', type: rows.some(option => option.type === 'size') ? 'multiple' : 'size', required: !rows.some(option => option.type === 'size'), minChoices: 0, maxChoices: 1, choices: [{ id: id(), nameAr: '', nameEn: '', priceDelta: 0 }] }])}
     />
  </section>;
}
