import type { Line, MenuItem, ProductOption, ProductSelection } from './types';
import type { Offer } from './HomeSettings';

export function activeOffer(item: MenuItem, now = new Date()) {
  return item.active !== false && (Boolean(item.campaignPercent) || activeItemOffer(item, now));
}

export function activeItemOffer(item: MenuItem, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const date = ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value).join("-");
  return item.active !== false && ((item.offerPercent != null && item.offerPercent > 0 && item.offerPercent < 100) || (item.offerPrice != null && item.offerPrice > 0 && item.offerPrice < item.price)) && (!item.offerStart || date >= item.offerStart) && (!item.offerEnd || date <= item.offerEnd);
}

export function appearsInOffersCategory(item: MenuItem, promotedItems: ReadonlySet<string>, now = new Date()) {
  return item.active !== false && (promotedItems.has(item.id) || activeItemOffer(item, now));
}
export function effectivePrice(item: MenuItem, now = new Date(), extra = 0, sizePrice = item.price) {
  const full = sizePrice + extra;
  let price = full;
  if (activeItemOffer(item, now)) {
    price = item.offerPercent != null && item.offerPercent > 0 && item.offerPercent < 100
      ? Math.max(1, Math.round(full * (100 - item.offerPercent) / 100))
      : Math.max(1, full - (item.price - item.offerPrice!));
  }
  return item.active !== false && item.campaignPercent
    ? Math.min(price, Math.max(1, Math.round(full * (100 - item.campaignPercent) / 100))) : price;
}

export function displayedDiscount(item: MenuItem, full: number, discounted: number, now = new Date()) {
  const itemPrice = effectivePrice({ ...item, campaignPercent: 0 }, now, 0, full);
  if (discounted < itemPrice) return item.campaignPercent;
  if (activeItemOffer(item, now) && item.offerPercent) return item.offerPercent;
  return Math.round(100 * (full - discounted) / full);
}

export function withCampaignPrice(item: MenuItem, restaurantId: string, offers: Offer[]): MenuItem {
  const campaignPercent = offers.reduce((best, offer) => !offer.hidden && offer.restaurantId === restaurantId
    && (!offer.itemIds?.length || offer.itemIds.includes(item.id))
    ? Math.max(best, offer.discountPercent ?? 0) : best, 0);
  return { ...item, campaignPercent };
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

export function repriceCartLine(line: Line, item: MenuItem, offers: Offer[]): Line {
  const { extra, sizePrice } = selectedOptionPrices(item, line.selections ?? []);
  return { ...line, price: effectivePrice(withCampaignPrice(item, line.restaurantId, offers), undefined, extra, sizePrice) };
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

export function configuredProduct(item: MenuItem, selections: ProductSelection[], t = (_ar: string, en: string) => en) {
  const labels: { ar: string; en: string }[] = [];
  for (const option of item.options || []) {
    const selection = selections.find(s => s.optionId === option.id);
    const ids = selection?.choiceIds || [];
    const text = selection?.text?.trim() || '';
    if (option.type === 'text') {
      if (option.required && !text) throw new Error(t(option.nameAr, option.nameEn));
      if (text.length > 300) throw new Error(t('بحد أقصى ٣٠٠ حرف', 'Maximum 300 characters'));
      if (text) labels.push({ ar: `${option.nameAr}: ${text}`, en: `${option.nameEn}: ${text}` });
    } else {
      const min = Math.max(option.required ? 1 : 0, option.minChoices);
      if (ids.length < min || ids.length > option.maxChoices || new Set(ids).size !== ids.length) throw new Error(t(option.nameAr, option.nameEn));
      const choices = ids.map(id => option.choices.find(c => c.id === id));
      if (choices.some(c => !c)) throw new Error(t('اختيار غير صحيح', 'Invalid choice'));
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
