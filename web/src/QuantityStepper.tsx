import type { Translate } from './Orders';

export default function QuantityStepper({ quantity, name, t, onDecrease, onIncrease }: { quantity: number; name: string; t: Translate; onDecrease: () => void; onIncrease: () => void }) {
  return <div className="stepper menu-quantity-stepper" role="group" aria-label={t('الكمية', 'Quantity') + ' ' + name}>
    <button type="button" aria-label={t('حذف واحد', 'Remove one') + ' ' + name} onClick={onDecrease}>−</button>
    <b aria-live="polite">{quantity}</b>
    <button type="button" aria-label={t('إضافة واحد', 'Add one') + ' ' + name} onClick={onIncrease}>+</button>
  </div>;
}
