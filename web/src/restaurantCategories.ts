import type { Translate } from './Orders';
export type RestaurantCategory = { id: string; nameAr: string; nameEn?: string | null; iconUrl?: string | null; iconIndex?: number | null };
export function categoryKey(value: string) {
  const key = value.normalize('NFKC').replace(/[\p{M}ـ]/gu, '').replace(/[أإآٱ]/g, 'ا').trim().replace(/\s+/g, ' ').toLowerCase();
  const aliases: Record<string, string> = { pizza: 'pizza', pizzas: 'pizza', 'بيتزا': 'pizza', burger: 'burger', burgers: 'burger', 'برجر': 'burger', 'برغر': 'burger', dessert: 'dessert', desserts: 'dessert', sweets: 'dessert', 'حلويات': 'dessert', grill: 'grill', grills: 'grill', grilled: 'grill', 'مشويات': 'grill', chicken: 'chicken', 'دجاج': 'chicken', 'فراخ': 'chicken', egyptian: 'egyptian', 'اكل مصري': 'egyptian', 'مصري': 'egyptian' };
  return aliases[key] || key;
}
export function findRestaurantCategory(value: string, categories: RestaurantCategory[]) {
  const key = categoryKey(value);
  return categories.find(c => c.id === value || c.id === key)
    ?? categories.find(c => categoryKey(c.nameAr) === key || (c.nameEn && categoryKey(c.nameEn) === key));
}
export function restaurantCategoryLabel(value: string, categories: RestaurantCategory[], t: Translate) {
  const saved = findRestaurantCategory(value, categories);
  return saved ? t(saved.nameAr, saved.nameEn || saved.nameAr) : value;
}
