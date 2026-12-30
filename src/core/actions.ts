// Дії зі сторінкою. Кожна повертає нову сторінку, стару не чіпає: на цьому тримається «Скасувати».

import { make, newId, ordered, type Content, type Device, type Item, type Look, type Page, type Place } from './model.ts';

/** Шлях від блока до елемента включно. Порожній, якщо такого немає. */
export function pathTo(items: Item[], id: string | null): Item[] {
  if (!id) return [];
  for (const item of items) {
    if (item.id === id) return [item];
    const deeper = pathTo(item.children, id);
    if (deeper.length) return [item, ...deeper];
  }
  return [];
}

export function find(page: Page, id: string | null): Item | undefined {
  return pathTo(page.items, id).at(-1);
}

export function parentOf(page: Page, id: string): Item | undefined {
  return pathTo(page.items, id).at(-2);
}

function mapItem(items: Item[], id: string, change: (item: Item) => Item): Item[] {
  let touched = false;
  const next = items.map((item) => {
    if (item.id === id) {
      touched = true;
      return change(item);
    }
    const children = mapItem(item.children, id, change);
    if (children === item.children) return item;
    touched = true;
    return { ...item, children };
  });
  return touched ? next : items;
}

export function change(page: Page, id: string, how: (item: Item) => Item): Page {
  const items = mapItem(page.items, id, how);
  return items === page.items ? page : { ...page, items };
}

export function setContent(page: Page, id: string, content: Partial<Content>): Page {
  return change(page, id, (item) => ({ ...item, content: { ...item.content, ...content } }));
}

/** Не тримаємо відмінність, яка збігається з комп’ютером: тоді «Скинути» завжди чесне. */
function difference<T extends object>(base: T, current: Partial<T> | undefined, patch: Partial<T>): Partial<T> | undefined {
  const merged = { ...current, ...patch };
  const kept = Object.entries(merged).filter(([key, value]) => JSON.stringify(base[key as keyof T]) !== JSON.stringify(value));
  return kept.length ? (Object.fromEntries(kept) as Partial<T>) : undefined;
}

function withPhone(item: Item, key: 'place' | 'look' | 'order', value: unknown): Item {
  const phone = { ...item.phone, [key]: value };
  if (value === undefined) delete phone[key];
  return { ...item, phone };
}

export function setPlace(page: Page, id: string, patch: Partial<Place>, device: Device): Page {
  return change(page, id, (item) =>
    device === 'phone'
      ? withPhone(item, 'place', difference(item.place, item.phone.place, patch))
      : { ...item, place: { ...item.place, ...patch } },
  );
}

export function setLook(page: Page, id: string, patch: Partial<Look>, device: Device): Page {
  return change(page, id, (item) =>
    device === 'phone'
      ? withPhone(item, 'look', difference(item.look, item.phone.look, patch))
      : { ...item, look: { ...item.look, ...patch } },
  );
}

export function resetPhone(page: Page, id: string): Page {
  return change(page, id, (item) => ({ ...item, phone: {} }));
}

/** Прибирає ряди, які редактор створив сам і в яких лишилося менше двох елементів. */
function tidy(items: Item[]): Item[] {
  let touched = false;
  const next = items.flatMap((item) => {
    const children = tidy(item.children);
    if (item.made && children.length < 2) {
      touched = true;
      return children.map((child) => {
        const big = child.kind === 'box' || child.kind === 'photo' || child.kind === 'line';
        return { ...child, place: { ...child.place, width: big ? ('full' as const) : ('auto' as const) } };
      });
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

/** Місце, куди стане елемент. */
export type Spot =
  | { type: 'in'; parentId: string | null; beforeId: string | null }
  /** Поруч з іншим елементом: контейнер для них створюється сам. */
  | { type: 'beside'; targetId: string; side: 'before' | 'after'; mode: 'row' | 'column' };

function place(items: Item[], item: Item, spot: Spot): Item[] {
  if (spot.type === 'beside') {
    return mapItem(items, spot.targetId, (target) => {
      const pair = [target, item].map((one) => {
        const big = one.kind === 'box' || one.kind === 'photo';
        return big && spot.mode === 'row' ? { ...one, place: { ...one.place, width: '1/2' as const } } : one;
      });
      if (spot.side === 'before') pair.reverse();
      return make('box', {
        name: spot.mode === 'row' ? 'Ряд' : 'Стовпчик',
        made: true,
        place: {
          mode: spot.mode,
          gap: 2,
          align: spot.mode === 'row' ? 'center' : 'start',
          width: target.place.width === 'auto' ? 'full' : target.place.width,
          span: target.place.span,
          rows: target.place.rows,
          before: target.place.before,
        },
        children: pair.map((one) => (one.id === target.id ? { ...one, place: { ...one.place, before: 'none' as const } } : one)),
      });
    });
  }
  if (spot.parentId === null) {
    // На самій сторінці лежать лише блоки, тому дрібний елемент отримує свій блок.
    const block = item.kind === 'box' ? item : make('box', { name: 'Новий блок', place: { pad: 5 }, children: [item] });
    return put(items, block, spot.beforeId);
  }
  return mapItem(items, spot.parentId, (parent) => ({ ...parent, children: put(parent.children, item, spot.beforeId) }));
}

export function insert(page: Page, item: Item, spot: Spot): Page {
  return { ...page, items: place(page.items, item, spot) };
}

export function remove(page: Page, id: string): Page {
  return { ...page, items: tidy(take(page.items, id)) };
}

export function move(page: Page, id: string, spot: Spot): Page {
  const item = find(page, id);
  if (!item) return page;
  // Контейнер не можна покласти в самого себе.
  const goal = spot.type === 'in' ? spot.parentId : spot.targetId;
  if (goal && pathTo([item], goal).length) return page;
  if (spot.type === 'in' && spot.beforeId === id) return page;
  if (spot.type === 'in') {
    const list = spot.parentId === null ? page.items : (find(page, spot.parentId)?.children ?? []);
    const at = list.findIndex((other) => other.id === id);
    if (at !== -1 && (list[at + 1]?.id ?? null) === spot.beforeId) return page;
  }
  return { ...page, items: tidy(place(take(page.items, id), item, spot)) };
}

function renew(item: Item): Item {
  const children = item.children.map(renew);
  const order = item.phone.order?.map((id) => {
    const at = item.children.findIndex((child) => child.id === id);
    return children[at]?.id ?? id;
  });
  return { ...item, id: newId(), children, phone: order ? { ...item.phone, order } : item.phone };
}

export function duplicate(page: Page, id: string): { page: Page; id: string } {
  const item = find(page, id);
  if (!item) return { page, id };
  const copy = renew(item);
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

/** Крок уперед або назад серед сусідів: те саме, що перетягнути, але з клавіатури. */
export function shift(page: Page, id: string, by: -1 | 1, device: Device): Page {
  const parent = parentOf(page, id);
  const list = parent ? ordered(parent, device) : page.items;
  const at = list.findIndex((item) => item.id === id);
  const to = at + by;
  if (at === -1 || to < 0 || to >= list.length) return page;
  const beforeId = (by === -1 ? list[to] : list[to + 1])?.id ?? null;
  if (device === 'phone' && parent) return phoneOrder(page, parent.id, id, beforeId);
  return move(page, id, { type: 'in', parentId: parent?.id ?? null, beforeId });
}

/** Виносить елемент із контейнера й ставить одразу після нього. */
export function moveOut(page: Page, id: string): Page {
  const path = pathTo(page.items, id);
  const parent = path.at(-2);
  if (!parent) return page;
  const outer = path.at(-3);
  const list = outer ? outer.children : page.items;
  const next = list[list.findIndex((item) => item.id === parent.id) + 1]?.id ?? null;
  return move(page, id, { type: 'in', parentId: outer?.id ?? null, beforeId: next });
}

/** Заносить елемент у сусідній контейнер: спершу в той, що перед ним, інакше в той, що після. */
export function moveIn(page: Page, id: string): Page {
  const parent = parentOf(page, id);
  if (!parent) return page;
  const at = parent.children.findIndex((item) => item.id === id);
  const before = parent.children[at - 1];
  const after = parent.children[at + 1];
  if (before?.kind === 'box') return move(page, id, { type: 'in', parentId: before.id, beforeId: null });
  if (after?.kind === 'box') return move(page, id, { type: 'in', parentId: after.id, beforeId: after.children[0]?.id ?? null });
  return page;
}
