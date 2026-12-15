import { categoryKey, findRestaurantCategory, type RestaurantCategory } from './restaurantCategories';

// Keep older restaurant assignments working when their saved names differ from the illustrated category.
const legacyAliases = [
  ['chicken', 'فراخ مقلية', 'Fried Chicken', 'دجاج مقلي', 'بروستد', 'fried-chicken'],
  ['pizza', 'بيتزا وفطير', 'Pizza & Feteer', 'فطير', 'فطائر', 'feteer', 'pizza and feteer'],
  ['shawarma', 'شاورما', 'Shawarma', 'شاورمه'],
  ['grill', 'مشويات', 'Grills', 'bbq'],
  ['kebda', 'كبدة', 'Kebda', 'كبده', 'liver'],
  ['falafel', 'فول وطعمية', 'Foul & Falafel', 'فول', 'طعمية', 'فلافل', 'فول وطعميه', 'foul', 'foul and falafel'],
  ['pasta', 'باستا', 'Pasta', 'مكرونة', 'مكرونه'],
  ['crepe', 'كريب', 'Crepe', 'crepes'],
  ['sushi', 'سوشي', 'Sushi', 'سوشى'],
  ['dessert', 'حلويات', 'Desserts'],
  ['drinks', 'مشروبات', 'Drinks', 'drink', 'beverages', 'عصائر'],
];

const aliases = new Map(legacyAliases.flatMap(row => row.map(name => [categoryKey(name), row[0]] as const)));

function legacyCuisineKey(value: string) {
  const key = categoryKey(value);
  return aliases.get(key) ?? key;
}

export function cuisineKey(value: string, categories: RestaurantCategory[]) {
  const saved = findRestaurantCategory(value, categories);
  if (saved && (saved.iconIndex != null || saved.iconUrl)) return saved.id;
  const keys = [value, saved?.nameAr ?? '', saved?.nameEn ?? ''].map(legacyCuisineKey);
  const illustrated = categories.find(entry => entry.iconIndex != null
    && [entry.id, entry.nameAr, entry.nameEn ?? ''].some(name => name && keys.includes(legacyCuisineKey(name))));
  return illustrated?.id ?? saved?.id ?? categoryKey(value);
}

export function cuisineIconPosition(index: number) {
  return `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 50}%`;
}
