import QuantityStepper from './QuantityStepper';
import { useEffect, useRef, useState } from 'react';
import RestaurantImage from './RestaurantImage';
import type { Line, MenuItem, ProductOption, ProductSelection } from './types';
import type { Translate } from './Orders';
import { configuredProduct, activeOffer, effectivePrice, selectedOptionPrices, startingPrice, configurationKey, findConfiguredCartLine } from './productOptions';

export default function ProductDetails({ item, money, t, onClose, onAdd, restaurantId, cartLines, onQuantity }: {
  item: MenuItem; money: (amount: number) => string;
  restaurantId: string; cartLines: Line[]; onQuantity: (key: string, delta: number) => void;
  t: Translate; onClose: () => void; onAdd?: (selections: ProductSelection[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selections, setSelections] = useState<ProductSelection[]>(() => cartLines[0]?.selections || []);
  const [error, setError] = useState('');
  const photoUrl = item.photoUrl?.trim();
  const key = configurationKey(restaurantId, item.id, selections);
  const matchingLine = findConfiguredCartLine(cartLines, restaurantId, item.id, selections);
  function change(value: ProductSelection) {
    setSelections(rows => [...rows.filter(s => s.optionId !== value.optionId), value]);
    setError('');
  }
  const sizeOption = item.options?.find(option => option.type === 'size');
  const needsSize = sizeOption && (sizeOption.required || sizeOption.minChoices > 0);
  const { extra, sizePrice } = selectedOptionPrices(item, selections);
  const selectedSize = selections.some(selection => selection.optionId === sizeOption?.id && selection.choiceIds?.length);
  const displaySizePrice = needsSize && !selectedSize ? startingPrice(item) : sizePrice;
  const now = new Date();
  function choicePrice(option: ProductOption, choice: ProductOption['choices'][number], selected: boolean) {
    if (option.type === 'size' && choice.sizePrice != null) {
      return money(effectivePrice(item, now, 0, choice.sizePrice));
    }
    if (choice.priceDelta <= 0) return null;
    const without = selected ? extra - choice.priceDelta : extra;
    const before = effectivePrice(item, now, without, displaySizePrice);
    const after = effectivePrice(item, now, without + choice.priceDelta, displaySizePrice);
    return '+' + money(after - before);
  }
  useEffect(() => {
    const element = dialog.current, overflow = document.body.style.overflow;
    element?.showModal(); document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.body.style.overflow = overflow
    };
  }, []);
  return <dialog
    ref={dialog}
    className="product-details"
    aria-labelledby="product-details-title"
    onCancel={onClose}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
  >
    <button type="button" className="product-details-close" aria-label={t('إغلاق', 'Close')} onClick={onClose} autoFocus>×</button>
    {photoUrl && <div className="product-details-photo"><RestaurantImage src={photoUrl} name={item.name} /></div>}
    <div className="product-details-copy">
      {item.category && <span className="eyebrow">{item.category}</span>}
      <h2 id="product-details-title">{item.name}</h2>{item.description && <p>{item.description}</p>}
      {(item.options || []).map(option => {
        const selection = selections.find(s => s.optionId === option.id);
        return <fieldset className="customer-option-group" key={option.id}><legend>{t(option.nameAr, option.nameEn)} {option.required && <small>{t('مطلوب', 'Required')}</small>}</legend>
          {option.type === 'text' ? <textarea
            aria-label={t(option.nameAr, option.nameEn)}
            maxLength={300}
            value={selection?.text || ''}
            onChange={e => change({ optionId: option.id, text: e.target.value })}
          /> : <>
            <p className="muted">{option.type !== 'multiple' ? t('اختار قيمة واحدة', 'Choose one') : t(`اختار من ${Math.max(option.required ? 1 : 0, option.minChoices)} إلى ${option.maxChoices}`, `Choose ${Math.max(option.required ? 1 : 0, option.minChoices)}–${option.maxChoices}`)}</p>
            {option.choices.map(choice => {
              const selected = selection?.choiceIds?.includes(choice.id) ?? false;
              const price = choicePrice(option, choice, selected);
              return <label className="option-checkbox" key={choice.id}><input
              type={option.type !== 'multiple' ? 'radio' : 'checkbox'}
              name={option.id}
              checked={selected}
              onChange={e => change({ optionId: option.id, choiceIds: option.type !== 'multiple' ? [choice.id] : e.target.checked ? [...(selection?.choiceIds || []), choice.id] : (selection?.choiceIds || []).filter(id => id !== choice.id) })}
            /><span>{t(choice.nameAr, choice.nameEn)}</span>{price && <small>{price}</small>}</label>;
            })}
            {!option.required && option.minChoices === 0 && <button type="button" className="text-button" onClick={() => change({ optionId: option.id, choiceIds: [] })}>{t('مسح الاختيار', 'Clear selection')}</button>}
          </>}
        </fieldset>;
      })}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="product-details-footer"><div className="offer-product-price">{activeOffer(item) && <del>{money(displaySizePrice + extra)}</del>}<strong>{money(effectivePrice(item, now, extra, displaySizePrice))}</strong></div>{onAdd && (matchingLine ? <QuantityStepper
        quantity={matchingLine.quantity}
        name={item.name}
        t={t}
        onDecrease={() => onQuantity(key, -1)}
        onIncrease={() => onQuantity(key, 1)}
      /> : <button
        type="button"
        className="primary"
        onClick={() => {
          try {
            configuredProduct(item, selections, t);
            onAdd(selections);
            onClose()
          } catch (e) {
            setError(t('راجع الاختيارات المطلوبة: ', 'Complete the required options: ') + (e as Error).message)
          }
        }}
      >{t('إضافة للسلة', 'Add to basket')} +</button>)}</div>
    </div>
  </dialog>;
}
