import type { Translate } from './OrderStatus';
import type { Order } from './types';

type Item = Order['items'][number];

export function selectedOptionText(item: Item, t: Translate) {
  const translated = t(item.selectedOptionsAr ?? '', item.selectedOptionsEn ?? '');
  return translated || orderOptionSummary(item.selectedOptions ?? '', t);
}

// Older orders stored only the display string. Preserve ambiguous free text.
export function orderOptionSummary(summary: string, t: Translate) {
  return summary.split(' · ').map(part => {
    const separator = part.indexOf(': ');
    if (separator < 0) return part;
    const names = part.slice(0, separator).split(' / ');
    if (names.length !== 2) return part;
    const [ar, en] = names.map(name => name.trim());
    const value = part.slice(separator + 2);
    const pairs = value.split(', ').map(choice => choice.split(' / '));
    const bilingual = pairs.every(([a, b, extra]) =>
      extra === undefined && b && /\p{Script=Arabic}/u.test(a) && /[a-z0-9]/i.test(b));
    const choices = bilingual ? pairs.map(([a, b]) => t(a, b)).join(t('، ', ', ')) : value;
    return (t(ar, en) || ar || en) + ': ' + choices;
  }).join(' · ');
}
