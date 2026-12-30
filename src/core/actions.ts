// Дії зі сторінкою. Кожна повертає нову сторінку, стару не чіпає: на цьому тримається «Скасувати».

import { flowOf, inFlow, isOver, make, newId, ordered, seen, type Content, type Device, type Flow, type Item, type Look, type Mode, type Page, type Place, type Target, type Width } from './model.ts';
import { adopt, alike, bare, cardOf, slotOf } from './list.ts';
import { find, mapItem, parentOf, pathTo, replace } from './tree.ts';

export { setApart, setList } from './list.ts';
export { find, parentOf, pathTo } from './tree.ts';

/** Змінює елемент. Якщо він у списку однакових карток, решта карток підхоплює зміну. */
export function change(page: Page, id: string, how: (item: Item) => Item): Page {
  return alike(replace(page, id, how), id);
}

/** Тексти, фото й посилання в кожної картки свої, тому тут решту карток не чіпаємо. */
export function setContent(page: Page, id: string, content: Partial<Content>): Page {
  return replace(page, id, (item) => ({ ...item, content: { ...item.content, ...content } }));
}

/** Не тримаємо відмінність, яка збігається з комп’ютером: тоді «Скинути» завжди чесне. */
function difference<T extends object>(base: T, own: Partial<T>): Partial<T> | undefined {
  // Ширина — виняток: без своєї телефон розтягує частку на весь екран, тож однакова теж щось означає.
  const kept = Object.entries(own).filter(([key, value]) => key === 'width' || JSON.stringify(base[key as keyof T]) !== JSON.stringify(value));
  return kept.length ? (Object.fromEntries(kept) as Partial<T>) : undefined;
}

function withPhone(item: Item, key: 'place' | 'look' | 'order', value: unknown): Item {
  const phone = { ...item.phone, [key]: value };
  if (value === undefined) delete phone[key];
  return { ...item, phone };
}

/** «Усюди» видно і на телефоні, тому його старі відмінності в цьому самому зникають. */
function without<T extends object>(own: Partial<T> | undefined, patch: Partial<T>): Partial<T> | undefined {
  const kept = Object.entries(own ?? {}).filter(([key]) => !(key in patch));
  return kept.length ? (Object.fromEntries(kept) as Partial<T>) : undefined;
}

function placed(item: Item, patch: Partial<Place>, target: Target): Item {
  if (target === 'phone') return withPhone(item, 'place', difference(item.place, { ...item.phone.place, ...patch }));
  const next = { ...item, place: { ...item.place, ...patch } };
  if (target === 'desktop') return next;
  const own = without(item.phone.place, patch);
  return withPhone(next, 'place', isPart(patch.width) ? { ...own, width: patch.width } : own);
}

export function setPlace(page: Page, id: string, patch: Partial<Place>, target: Target): Page {
  return change(page, id, (item) => placed(item, patch, target));
}

export function setLook(page: Page, id: string, patch: Partial<Look>, target: Target): Page {
  return change(page, id, (item) => {
    if (target === 'phone') return withPhone(item, 'look', difference(item.look, { ...item.phone.look, ...patch }));
    const next = { ...item, look: { ...item.look, ...patch } };
    return target === 'desktop' ? next : withPhone(next, 'look', without(item.phone.look, patch));
  });
}

/** Чи має телефон щось своє в цьому елементі. */
export function differs({ phone, place }: Item): boolean {
  return Object.keys(phone).length > 0 || place.phoneFlow !== 'auto' || place.onPhone !== 'auto' || place.overOnPhone !== 'keep';
}

export function resetPhone(page: Page, id: string): Page {
  return change(page, id, (item) => ({ ...item, phone: {}, place: { ...item.place, phoneFlow: 'auto', onPhone: 'auto', overOnPhone: 'keep' } }));
}

// ——— Ряд, стовпчик і ширина ———

const PART: Partial<Record<Width, number>> = { '1/4': 1 / 4, '1/3': 1 / 3, '1/2': 1 / 2, '2/3': 2 / 3, '3/4': 3 / 4 };
const isPart = (width: Width | undefined): width is Width => width !== undefined && width in PART;
const deviceOf = (target: Target): Device => (target === 'desktop' ? 'desktop' : 'phone');

/** Скільки ряду разом займають вибрані частки. Більше за одиницю — хтось перейде на новий рядок. */
const filled = (items: Item[], device: Device) =>
  items.reduce((sum, item) => sum + (inFlow(item, device) ? (PART[seen(item, device).place.width] ?? 0) : 0), 0);
const FULL = 1.01;

const shareAll = (items: Item[], target: Target, except?: string) =>
  items.map((item) => (item.id !== except && isPart(seen(item, deviceOf(target)).place.width) ? placed(item, { width: 'full' }, target) : item));

/** На телефоні дві картки по третині лишили б третину екрана порожньою, тож ділять ряд навпіл. */
function stretched(items: Item[]): Item[] {
  const line = items.filter((item) => inFlow(item, 'phone'));
  const loose = filled(line, 'phone') < 0.99 && line.every((item) => isPart(seen(item, 'phone').place.width));
  return loose ? shareAll(items, 'phone') : items;
}

/** Повертає контейнер в інший режим так, щоб вміст справді став рядом і тримався того ж краю. */
function turn(item: Item, mode: Mode, target: Target): Item {
  if (mode === item.place.mode) return item;
  const { align, along } = item.place;
  const wasRow = item.place.mode === 'row';
  const sideways = wasRow ? along : align === 'stretch' ? 'start' : align;
  const cards = item.children.length > 0 && item.children.every((child) => child.kind === 'box');
  const place: Place = mode === 'row' ? { ...item.place, mode, along: sideways, align: cards ? 'stretch' : 'center' } : { ...item.place, mode, align: sideways, along: 'start' };
  const crowded = mode === 'row' && (filled(item.children, 'desktop') > FULL || (target === 'both' && filled(item.children, 'phone') > FULL));
  return { ...item, place, children: crowded ? shareAll(item.children, target) : item.children };
}

/**
 * Як стоїть вміст. Ряд із комп’ютера на телефоні сам стає стовпчиком,
 * тому вибране на екрані телефона запам’ятовуємо окремо: інакше людина натиснула б «Ряд» і нічого не побачила.
 */
export function setFlow(page: Page, id: string, flow: Flow, target: Target): Page {
  return change(page, id, (item) => {
    if (target === 'desktop') return flow === 'two' ? item : turn(item, flow, target);
    let next = item;
    if (target === 'both') {
      if (item.place.mode === 'column' && flow !== 'column') next = turn(item, flow === 'grid' ? 'grid' : 'row', target);
      else if (item.place.mode === 'row' && flow === 'column' && flowOf(item, 'phone') === 'row') next = turn(item, 'column', target);
    }
    const auto: Item = { ...next, place: { ...next.place, phoneFlow: 'auto' } };
    const wanted = flow === 'grid' ? 'column' : flow;
    if (flowOf(auto, 'phone') === wanted) return auto;
    const crowded = wanted === 'row' && filled(next.children, 'phone') > FULL;
    const children = crowded ? shareAll(next.children, target) : wanted === 'row' ? stretched(next.children) : next.children;
    return { ...next, place: { ...next.place, phoneFlow: wanted }, children };
  });
}

/** Ширина елемента. У ряду сусіди поступаються місцем, щоб ніхто не впав на новий рядок. */
export function setWidth(page: Page, id: string, width: Width, target: Target): Page {
  const device = deviceOf(target);
  const next = setPlace(page, id, { width }, target);
  const parent = parentOf(page, id);
  // В однакових карток ширина спільна, ділити її між ними нема чого.
  if (!parent || parent.list || flowOf(parent, device) !== 'row') return next;
  const children = find(next, parent.id)!.children;
  // Ряд, що й так стоїть у кілька рядків (шість карток по третині), лишаємо, як є.
  if (filled(parent.children, device) > FULL || filled(children, device) <= FULL) return next;
  return change(next, parent.id, (row) => ({ ...row, children: shareAll(row.children, target, id) }));
}

/** Прибирає ряди, які редактор створив сам і в яких лишилося менше двох елементів. */
function tidy(items: Item[]): Item[] {
  let touched = false;
  const next = items.flatMap((item) => {
    const children = tidy(item.children);
    if (item.made && children.length < 2) {
      touched = true;
      const { width, span, rows } = item.place;
      // Стовпчик стояв у ряду замість елемента, тож віддає йому своє місце.
      return item.place.mode === 'column' ? children.map((child) => ({ ...child, place: { ...child.place, width, span, rows } })) : children;
    }
    if (children === item.children) return [item];
    touched = true;
    return [{ ...item, children }];
  });
  return touched ? next : items;
}

function take(items: Item[], id: string): Item[] {
  let touched = false;
  const next: Item[] = [];
  for (const item of items) {
    if (item.id === id) {
      touched = true;
      continue;
    }
    const children = take(item.children, id);
    if (children !== item.children) {
      touched = true;
      next.push({ ...item, children });
    } else next.push(item);
  }
  return touched ? next : items;
}

function put(list: Item[], item: Item, beforeId: string | null): Item[] {
  const at = beforeId ? list.findIndex((other) => other.id === beforeId) : -1;
  return at === -1 ? [...list, item] : [...list.slice(0, at), item, ...list.slice(at)];
}

/** Те саме для списку однакових карток: він спершу вдягає новенького так, як решту. */
function join(parent: Item, item: Item, beforeId: string | null, whole: boolean): Item {
  const cards = adopt(parent, item, whole);
  return { ...parent, children: put(cards.slice(0, -1), cards.at(-1)!, beforeId) };
}

/** Місце, куди стане елемент. */
export type Spot =
  | { type: 'in'; parentId: string | null; beforeId: string | null }
  /** Поруч з іншим елементом: контейнер для них створюється сам. */
  | { type: 'beside'; targetId: string; side: 'before' | 'after'; mode: 'row' | 'column' };

/** Спільний контейнер для двох елементів, яких поставили поруч або один під одним. */
function wrap(target: Item, item: Item, side: 'before' | 'after', mode: 'row' | 'column', device: Device): Item {
  const row = mode === 'row';
  const pair = (side === 'before' ? [item, target] : [target, item]).map((one): Item => {
    const place: Place = { ...one.place, before: 'none', width: !row && isPart(one.place.width) ? 'full' : one.place.width };
    return { ...one, place };
  });
  const everywhere = device === 'phone' ? 'both' : 'desktop';
  const crowded = row && (filled(pair, 'desktop') > FULL || filled(pair, device) > FULL);
  const children = crowded ? shareAll(pair, everywhere) : row && device === 'phone' ? stretched(pair) : pair;
  return make('box', {
    name: row ? 'Ряд' : 'Стовпчик',
    made: true,
    place: {
      mode,
      gap: 2,
      align: !row ? 'start' : pair.every((one) => one.kind === 'box') ? 'stretch' : 'center',
      width: row ? 'full' : target.place.width,
      span: target.place.span,
      rows: target.place.rows,
      before: target.place.before,
      // Поставили поруч на екрані телефона — на телефоні й мають стояти поруч.
      phoneFlow: row && device === 'phone' ? 'row' : 'auto',
    },
    children,
  });
}

function place(items: Item[], item: Item, spot: Spot, device: Device, whole: boolean): Item[] {
  if (spot.type === 'beside') return mapItem(items, spot.targetId, (target) => wrap(target, item, spot.side, spot.mode, device));
  if (spot.parentId === null) {
    // На самій сторінці лежать лише блоки, тому дрібний елемент отримує свій блок. І ряд, який зробив редактор: він колись розпадеться.
    const block = item.kind === 'box' && !item.made ? item : make('box', { name: 'Новий блок', place: { pad: 5 }, children: [item] });
    return put(items, block, spot.beforeId);
  }
  return mapItem(items, spot.parentId, (parent) => {
    const next = join(parent, item, spot.beforeId, whole);
    // На телефоні поставили в ряд. З великим елементом він сам склався б у стовпчик, а людина цілилася саме в ряд.
    const broken = device === 'phone' && flowOf(parent, 'phone') === 'row' && flowOf(next, 'phone') !== 'row';
    return broken ? { ...next, place: { ...next.place, phoneFlow: 'row' } } : next;
  });
}

/** Усередину буває лише контейнер. Текст чи фото вмісту не показують, і елемент там зник би. */
const holds = (page: Page, spot: Spot) => spot.type === 'beside' || spot.parentId === null || find(page, spot.parentId)?.kind === 'box';

/** Збоку від картки в списку стає ще одна картка: ряд усередині списку його зламав би. */
function straight(page: Page, spot: Spot): Spot {
  const list = spot.type === 'beside' ? parentOf(page, spot.targetId) : undefined;
  if (spot.type === 'in' || !list?.list) return spot;
  const at = list.children.findIndex((card) => card.id === spot.targetId);
  return { type: 'in', parentId: list.id, beforeId: list.children[spot.side === 'before' ? at : at + 1]?.id ?? null };
}

/** Елемент став у картку — решта карток отримує такий самий. Нову картку при цьому за зразок не беремо. */
const settled = (page: Page, id: string) => (cardOf(page, id)?.card.id === id ? page : alike(page, id));

/** Телефон може мати в контейнері свій порядок. Тоді ставимо й там, куди показали. */
function alsoOnPhone(page: Page, id: string, spot: Spot, device: Device): Page {
  if (device === 'desktop' || spot.type !== 'in' || !spot.parentId || !find(page, spot.parentId)?.phone.order) return page;
  return phoneOrder(page, spot.parentId, id, spot.beforeId);
}

export function insert(page: Page, item: Item, where: Spot, device: Device = 'desktop'): Page {
  const spot = straight(page, where);
  if (!holds(page, spot)) return page;
  const inCard = cardOf(page, spot.type === 'in' ? spot.parentId : spot.targetId);
  const next = { ...page, items: place(page.items, inCard ? bare(item) : item, spot, device, false) };
  return settled(alsoOnPhone(next, item.id, spot, device), item.id);
}

/** Ставить на сторінку цілий блок: шапку — нагору, підвал — донизу, решту — після блока, де людина зараз. */
export function addBlock(page: Page, block: Item, nearId: string | null): Page {
  const { items } = page;
  const near = pathTo(items, nearId)[0];
  const footer = items.findIndex((item) => item.role === 'footer');
  const last = footer === -1 ? items.length : footer;
  const at = block.role === 'header' ? 0 : block.role === 'footer' ? items.length : Math.min(near ? items.indexOf(near) + 1 : last, last);
  return insert(page, block, { type: 'in', parentId: null, beforeId: items[at]?.id ?? null });
}

export function remove(page: Page, id: string): Page {
  const card = cardOf(page, id)?.card.id;
  const next = { ...page, items: tidy(take(page.items, id)) };
  return card && card !== id ? alike(next, card) : next;
}

export function move(page: Page, id: string, where: Spot, device: Device = 'desktop'): Page {
  const item = find(page, id);
  if (!item) return page;
  const spot = straight(page, where);
  if (!holds(page, spot)) return page;
  // Контейнер не можна покласти в самого себе.
  const goal = spot.type === 'in' ? spot.parentId : spot.targetId;
  if (goal && pathTo([item], goal).length) return page;
  // Елемент однакової картки живе лише в ній, а сама картка не залазить у сусідню: інакше решта карток не знала б, що робити.
  const from = cardOf(page, id);
  const to = cardOf(page, goal);
  if (from && (from.card.id === id ? to?.list === from.list : to?.card !== from.card)) return page;
  if (spot.type === 'in') {
    if (spot.beforeId === id) return page;
    const parent = spot.parentId === null ? undefined : find(page, spot.parentId);
    const list = parent ? ordered(parent, device) : page.items;
    const at = list.findIndex((other) => other.id === id);
    if (at !== -1 && (list[at + 1]?.id ?? null) === spot.beforeId) return page;
  }
  const next = { ...page, items: tidy(place(take(page.items, id), to && to.card !== from?.card ? bare(item) : item, spot, device, true)) };
  return settled(alsoOnPhone(next, id, spot, device), id);
}

/** Копія з новими id. У картках списку місця лишаються спільними, інакше він копію не впізнає. */
function renew(item: Item, inList: boolean): Item {
  const children = item.children.map((child) => renew(child, inList || item.list === true));
  const order = item.phone.order?.map((id) => children[item.children.findIndex((child) => child.id === id)]?.id ?? id);
  const { slot, ...rest } = item;
  return { ...rest, ...(inList ? { slot: slotOf(item) } : {}), id: newId(), children, phone: order ? { ...item.phone, order } : item.phone };
}

export function duplicate(page: Page, id: string): { page: Page; id: string } {
  const item = find(page, id);
  if (!item) return { page, id };
  const copy = renew(item, cardOf(page, id)?.card.id === id);
  const parent = parentOf(page, id);
  const list = parent ? parent.children : page.items;
  const next = list[list.findIndex((other) => other.id === id) + 1]?.id ?? null;
  return { page: insert(page, copy, { type: 'in', parentId: parent?.id ?? null, beforeId: next }), id: copy.id };
}

/** Новий порядок лише на телефоні. На комп’ютері все лишається, як було. */
export function phoneOrder(page: Page, parentId: string, id: string, beforeId: string | null): Page {
  return change(page, parentId, (parent) => {
    const rest = ordered(parent, 'phone').map((child) => child.id).filter((other) => other !== id);
    const at = beforeId ? rest.indexOf(beforeId) : -1;
    const order = at === -1 ? [...rest, id] : [...rest.slice(0, at), id, ...rest.slice(at)];
    const same = parent.children.every((child, index) => child.id === order[index]);
    return withPhone(parent, 'order', same ? undefined : order);
  });
}

/** Крок уперед або назад серед сусідів: те саме, що перетягнути, але кнопкою. */
export function shift(page: Page, id: string, by: -1 | 1, target: Target): Page {
  const device = deviceOf(target);
  const parent = parentOf(page, id);
  const all = parent ? ordered(parent, device) : page.items;
  const self = all.find((item) => item.id === id);
  if (!self) return page;
  // Через закріплене поверх переступаємо: на око воно в порядку не стоїть.
  const list = isOver(self, device) ? all : all.filter((item) => item === self || inFlow(item, device));
  const at = list.indexOf(self);
  const to = at + by;
  if (to < 0 || to >= list.length) return page;
  const beforeId = (by === -1 ? list[to] : list[to + 1])?.id ?? null;
  if (target === 'phone' && parent) return phoneOrder(page, parent.id, id, beforeId);
  return move(page, id, { type: 'in', parentId: parent?.id ?? null, beforeId }, device);
}

const alikeKind = (one: Item, item: Item) => (one.made ? one.children.some((child) => child.kind === item.kind) : one.kind === item.kind);

/** Ставить елемент в один ряд із сусідом. Нема з ким — сторінка лишається та сама. */
export function pairUp(page: Page, id: string, device: Device): Page {
  const item = find(page, id);
  const parent = parentOf(page, id);
  if (!item || !parent || parent.role === 'header' || !inFlow(item, device) || flowOf(parent, device) !== 'column') return page;
  const line = ordered(parent, device).filter((child) => inFlow(child, device));
  if (line.length < 2) return page;
  // Картки, що на телефоні самі склалися в стовпчик, на комп’ютері вже стоять рядом. Їм досить стати по дві.
  if (parent.place.mode !== 'column') return setFlow(page, parent.id, 'two', 'phone');
  // Однакові картки стають рядом усі разом.
  if (parent.list) return device === 'phone' ? setFlow(page, parent.id, 'two', 'both') : setFlow(page, parent.id, 'row', 'desktop');
  const at = line.indexOf(item);
  const neighbours = [line[at + 1], line[at - 1]].filter((one) => one !== undefined);
  // Третя картка має піти до перших двох, а не до підпису під нею.
  const other = neighbours.find((one) => alikeKind(one, item)) ?? neighbours[0]!;
  const after = line.indexOf(other) < at;
  if (other.made && flowOf(other, device) === 'row') {
    return move(page, id, { type: 'in', parentId: other.id, beforeId: after ? null : (ordered(other, device)[0]?.id ?? null) }, device);
  }
  return move(page, id, { type: 'beside', targetId: other.id, side: after ? 'after' : 'before', mode: 'row' }, device);
}

/** Забирає елемент із ряду. Двох, що лишилися самі, ряд відпускає теж. */
export function leaveRow(page: Page, id: string, device: Device): Page {
  const parent = parentOf(page, id);
  if (!parent || parent.role === 'header') return page;
  const flow = flowOf(parent, device);
  if (flow === 'two') return setFlow(page, parent.id, 'column', 'phone');
  return flow === 'row' ? moveOut(page, id, device) : page;
}

/** Виносить елемент із контейнера й ставить одразу після нього. */
export function moveOut(page: Page, id: string, device: Device = 'desktop'): Page {
  const path = pathTo(page.items, id);
  const parent = path.at(-2);
  if (!parent) return page;
  const outer = path.at(-3);
  const list = outer ? ordered(outer, device) : page.items;
  const next = list[list.findIndex((item) => item.id === parent.id) + 1]?.id ?? null;
  return move(page, id, { type: 'in', parentId: outer?.id ?? null, beforeId: next }, device);
}

/** Заносить елемент у сусідній контейнер: спершу в той, що перед ним, інакше в той, що після. */
export function moveIn(page: Page, id: string, device: Device = 'desktop'): Page {
  const parent = parentOf(page, id);
  if (!parent) return page;
  const list = ordered(parent, device);
  const at = list.findIndex((item) => item.id === id);
  const before = list[at - 1];
  const after = list[at + 1];
  if (before?.kind === 'box') return move(page, id, { type: 'in', parentId: before.id, beforeId: null }, device);
  if (after?.kind === 'box') return move(page, id, { type: 'in', parentId: after.id, beforeId: ordered(after, device)[0]?.id ?? null }, device);
  return page;
}
