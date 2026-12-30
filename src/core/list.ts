// Однакові картки. Оформлення в усіх карток списку спільне, а тексти й фото в кожної свої.
// Показ сторінки про списки не знає: однаковими картки лишає дія, яка міняє одну з них.

import { make, newId, type Item, type Page } from './model.ts';
import { flat, pathTo, replace } from './tree.ts';

/** Картка, у якій лежить елемент (або якою він є), і її список. */
export function cardOf(page: Page, id: string | null): { list: Item; card: Item } | undefined {
  const path = pathTo(page.items, id);
  const at = path.findIndex((item) => item.list);
  const list = path[at];
  const card = path[at + 1];
  return list && card?.kind === 'box' ? { list, card } : undefined;
}

/** Місце елемента в картці. За ним картки впізнають, що в них спільне. */
export const slotOf = (item: Item) => item.slot ?? item.id;

/** Те саме в решті карток: воно зміниться разом із цим елементом. */
export function twinsOf(page: Page, id: string): string[] {
  const home = cardOf(page, id);
  if (!home) return [];
  const others = home.list.children.filter((one) => one !== home.card && one.kind === 'box');
  if (home.card.id === id) return others.map((one) => one.id);
  const slot = flat(home.card.children).filter((item) => item.id === id).map(slotOf)[0];
  return others.flatMap((one) => flat(one.children).filter((item) => slotOf(item) === slot).map((item) => item.id));
}

/** Прийшло в картку ззовні. Старе місце могло б збігтися з чужим, а список у картці ми не дозволяємо. */
export function bare({ list, apart, ...item }: Item): Item {
  return { ...item, slot: newId(), children: item.children.map(bare) };
}

/** Доки список був вимкнений, в одну картку могли покласти двох із того самого місця. Другий дістає своє. */
function distinct(card: Item): Item {
  const taken = new Set<string>();
  const walk = (item: Item): Item => {
    const slot = taken.has(slotOf(item)) ? newId() : slotOf(item);
    taken.add(slot);
    return { ...item, slot, children: item.children.map(walk) };
  };
  return { ...card, children: card.children.map(walk) };
}

/** Порядок на телефоні записано через id, а вони в кожної картки свої. */
function phoneOf(from: Item, children: Item[]): Item['phone'] {
  if (!from.phone.order) return from.phone;
  const order = from.phone.order.flatMap((id) => children[from.children.findIndex((child) => child.id === id)]?.id ?? []);
  return { ...from.phone, order };
}

const same = (one: Item, two: Item) => JSON.stringify(one) === JSON.stringify(two);

type Fits = (place: Item, item: Item) => boolean;
const BY_SLOT: Fits[] = [(place, item) => slotOf(place) === slotOf(item)];
/** Картки, які досі жили окремо: шукаємо те саме за назвою й виглядом, потім хоч за видом. */
const BY_LOOK: Fits[] = [
  ...BY_SLOT,
  (place, item) => place.name === item.name && place.look.text === item.look.text,
  (place, item) => place.look.text === item.look.text,
  () => true,
];

/** Збирає картку за зразком, а тексти й фото бере з неї самої. Чого в ній бракує, те копіює або ховає. */
function dress(pattern: Item, card: Item, rules: Fits[], missing: 'copy' | 'hide'): Item {
  const own = new Map<string, Item>();
  const spare = flat(card.children);
  for (const fits of rules) {
    for (const place of flat(pattern.children)) {
      if (own.has(slotOf(place))) continue;
      const at = spare.findIndex((item) => item.kind === place.kind && fits(place, item));
      if (at !== -1) own.set(slotOf(place), spare.splice(at, 1)[0]!);
    }
  }

  const build = (from: Item): Item => {
    const mine = own.get(slotOf(from));
    const children = from.children.map(build);
    const content = mine?.content ?? (missing === 'hide' ? { ...from.content, off: true } : from.content);
    const next: Item = { ...from, id: mine?.id ?? newId(), slot: slotOf(from), content, phone: phoneOf(from, children), children };
    return mine && same(mine, next) ? mine : next;
  };

  const children = pattern.children.map(build);
  const { apart, ...common } = pattern;
  const phone = phoneOf(pattern, children);
  const next: Item = { ...common, id: card.id, name: card.name, content: card.content, phone, children };
  if (card.apart) next.apart = true;
  // Виділена картка тримає своє тло й решті його не нав’язує.
  if (card.apart || apart) {
    next.look = card.look;
    next.phone = { ...phone };
    delete next.phone.look;
    if (card.phone.look) next.phone.look = card.phone.look;
  }
  return same(card, next) ? card : next;
}

/** Що з картки не знайшло собі місця за зразком. Без цього перевдягання мовчки губило б слова й фото. */
function leftover(card: Item, dressed: Item): Item[] {
  const used = new Set(flat(dressed.children).map((one) => one.id));
  return flat(card.children).filter((one) => one.kind !== 'box' && !used.has(one.id));
}

/** Решта карток списку стає такою, як та, у якій щойно щось змінили. */
export function alike(page: Page, id: string): Page {
  const home = cardOf(page, id);
  if (!home) return page;
  const { list, card } = home;
  const children = list.children.map((one) => (one === card || one.kind !== 'box' ? one : dress(card, one, BY_SLOT, 'copy')));
  return children.every((one, at) => one === list.children[at]) ? page : replace(page, list.id, (old) => ({ ...old, children }));
}

/**
 * Новий елемент у готовому списку стає ще однією карткою, такою, як решта. Повертає всіх дітей списку, нова картка остання.
 * whole: елемент перенесли зі сторінки, тож нічого з нього губити не можна. Чого в картках немає, те в решти з’являється схованим.
 */
export function adopt(list: Item, item: Item, whole: boolean): Item[] {
  const cards = list.children.filter((child) => child.kind === 'box');
  const pattern = cards.find((child) => !child.apart) ?? cards[0];
  if (!list.list || !pattern) return [...list.children, item];
  const given = item.kind === 'box' ? item : make('box', { name: pattern.name, children: [item] });
  const card = dress(pattern, given, BY_LOOK, 'copy');
  const extra = whole ? leftover(given, card).map(bare) : [];
  if (!extra.length) return [...list.children, card];
  const wide = { ...card, children: [...card.children, ...extra] };
  return [...list.children.map((one) => (one.kind === 'box' ? dress(wide, one, BY_SLOT, 'hide') : one)), wide];
}

/** Чи схожі діти контейнера на картки одного списку. Список у списку не дозволяємо: незрозуміло було б, яка картка головна. */
export function canList({ children }: Item): boolean {
  const first = children[0]?.children[0]?.kind;
  return children.length > 1 && children.every((one) => one.kind === 'box' && one.children[0]?.kind === first && one.children.length > 0) && !flat(children).some((one) => one.list);
}

export function setList(page: Page, id: string, on: boolean): Page {
  return replace(page, id, ({ list, ...item }) => {
    if (!on) return item;
    const size = (one: Item) => flat(one.children).length;
    const cards = item.children.filter((child) => child.kind === 'box');
    const fullest = cards.find((one) => cards.every((other) => size(other) <= size(one)));
    if (!fullest) return { ...item, list: true };
    // За зразок беремо найповнішу картку. Чого в ній бракує проти решти, те додаємо схованим.
    const pattern = cards.reduce((wide, one) => {
      const extra = one === fullest ? [] : leftover(one, dress(wide, one, BY_LOOK, 'hide'));
      return { ...wide, children: [...wide.children, ...extra.map((lost) => ({ ...bare(lost), id: newId(), content: { ...lost.content, off: true } }))] };
    }, distinct(fullest));
    return { ...item, list: true, children: item.children.map((one) => (one.kind !== 'box' ? one : one === fullest ? pattern : dress(pattern, one, BY_LOOK, 'hide'))) };
  });
}

/** Виділяє одну картку: її тло, кути й тінь більше не залежать від решти. */
export function setApart(page: Page, id: string, on: boolean): Page {
  const next = replace(page, id, ({ apart, ...item }) => (on ? { ...item, apart: true } : item));
  const home = cardOf(next, id);
  const pattern = home?.list.children.find((one) => one.kind === 'box' && one.id !== id && !one.apart);
  return on || !pattern ? next : replace(next, id, (card) => dress(pattern, card, BY_SLOT, 'copy'));
}
