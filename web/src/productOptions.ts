import type { Line, MenuItem, ProductOption, ProductSelection } from './types';

export function activeOffer(item: MenuItem, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const date = ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value).join("-");
  return item.active !== false && ((item.offerPercent != null && item.offerPercent > 0 && item.offerPercent < 100) || (item.offerPrice != null && item.offerPrice > 0 && item.offerPrice < item.price)) && (!item.offerStart || date >= item.offerStart) && (!item.offerEnd || date <= item.offerEnd);
}
export function effectivePrice(item: MenuItem, now = new Date(), extra = 0, sizePrice = item.price) {
  const full = sizePrice + extra;
  if (!activeOffer(item, now)) return full;
  if (item.offerPercent != null) return Math.max(1, Math.round(full * (100 - item.offerPercent) / 100));
  return Math.max(1, full - (item.price - item.offerPrice!));
}

export function selectedOptionPrices(item: MenuItem, selections: ProductSelection[]) {
  let extra = 0;
  let sizePrice = item.price;
  for (const option of item.options || []) {
    const ids = selections.find(selection => selection.optionId === option.id)?.choiceIds;
    for (const choice of option.choices.filter(choice => ids?.includes(choice.id))) {
      if (option.type === 'size' && choice.sizePrice != null) sizePrice = choice.sizePrice;
      else extra += choice.priceDelta;
    }
  }
  return { extra, sizePrice };
}

export function startingPrice(item: MenuItem) {
  const size = item.options?.find(option => option.type === 'size');
  if (!size?.choices.length) return item.price;
  return size.choices.reduce((lowest, choice) => Math.min(lowest, choice.sizePrice ?? item.price),
    size.required || size.minChoices > 0 ? Infinity : item.price);
}

export function localizedItemName(item: MenuItem, language: string) {
  return (language === 'ar' ? item.nameAr : item.nameEn) || item.name;
}

export function configuredProduct(item: MenuItem, selections: ProductSelection[]) {
  const labels: { ar: string; en: string }[] = [];
  for (const option of item.options || []) {
    const selection = selections.find(s => s.optionId === option.id);
    const ids = selection?.choiceIds || [];
    const text = selection?.text?.trim() || '';
    if (option.type === 'text') {
      if (option.required && !text) throw new Error(`${option.nameAr} / ${option.nameEn}`);
      if (text.length > 300) throw new Error('Maximum 300 characters / بحد أقصى ٣٠٠ حرف');
      if (text) labels.push({ ar: `${option.nameAr}: ${text}`, en: `${option.nameEn}: ${text}` });
    } else {
      const min = Math.max(option.required ? 1 : 0, option.minChoices);
      if (ids.length < min || ids.length > option.maxChoices || new Set(ids).size !== ids.length) throw new Error(`${option.nameAr} / ${option.nameEn}`);
      const choices = ids.map(id => option.choices.find(c => c.id === id));
      if (choices.some(c => !c)) throw new Error('Invalid choice / اختيار غير صحيح');
      if (choices.length) labels.push({ ar: `${option.nameAr}: ${choices.map(c => c!.nameAr).join('، ')}`, en: `${option.nameEn}: ${choices.map(c => c!.nameEn).join(', ')}` });
    }
  }
  const { extra, sizePrice } = selectedOptionPrices(item, selections);
  return { price: effectivePrice(item, undefined, extra, sizePrice), labels };
}

export function configurationKey(restaurantId: string, itemId: string, selections: ProductSelection[] = []) {
  return JSON.stringify([restaurantId, itemId, selections.filter(s => s.choiceIds?.length || s.text?.trim()).map(s => [s.optionId, [...(s.choiceIds || [])].sort(), s.text?.trim() || '']).sort((a, b) => String(a[0]).localeCompare(String(b[0])))]);
}

export function readProductOptions(data: FormData): ProductOption[] {
  return JSON.parse(String(data.get('productOptions') || '[]'));
}

export function findConfiguredCartLine(lines: Line[], restaurantId: string, itemId: string, selections: ProductSelection[]) {
  const key = configurationKey(restaurantId, itemId, selections);
  return lines.find(line => (line.key || configurationKey(line.restaurantId, line.menuItemId, line.selections)) === key);
}
