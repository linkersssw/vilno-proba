// Куди стане елемент, який тягнуть. Рахуємо за тим, що справді видно на полотні.

import { find, parentOf, pathTo, type Spot } from '../core/actions.ts';
import type { Part } from '../core/blocks.ts';
import { cardOf } from '../core/list.ts';
import { flowOf, isOver, ordered, type Device, type Item, type Page, type Target } from '../core/model.ts';
import { titleOf } from './state.ts';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Drop {
  /** null — сюди не можна, а text пояснює чому. */
  spot: Spot | { type: 'order'; parentId: string; beforeId: string | null } | null;
  line: Rect | null;
  /** Порожній контейнер підсвічуємо цілим, бо лінії нема між чим стати. */
  area: Rect | null;
  hostId: string | null;
  text: string;
}

interface Kid {
  item: Item;
  rect: DOMRect;
}

export const elementOf = (board: Element, id: string) => board.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);

/** Прямокутник вмісту контейнера: без відступів. */
export function contentRect(element: HTMLElement): Rect {
  const rect = element.getBoundingClientRect();
  const scale = rect.width / element.offsetWidth || 1;
  const css = getComputedStyle(element);
  const left = parseFloat(css.paddingLeft) * scale;
  const top = parseFloat(css.paddingTop) * scale;
  return {
    left: rect.left + left,
    top: rect.top + top,
    width: rect.width - left - parseFloat(css.paddingRight) * scale,
    height: rect.height - top - parseFloat(css.paddingBottom) * scale,
  };
}

interface Ask {
  board: HTMLElement;
  page: Page;
  device: Device;
  target: Target;
  /** Наявний елемент, який переносять. Нового ще немає в сторінці, тож у нього null. */
  id: string | null;
  /** Готовий блок стає лише між блоками. */
  block: boolean;
  /** Контейнер може стати й окремим блоком сторінки. */
  box: boolean;
  x: number;
  y: number;
}

const NO: Omit<Drop, 'text'> = { spot: null, line: null, area: null, hostId: null };

/** «Лише телефон» міняє порядок. Будова сторінки спільна, тому ряди й перенесення роблять «Усюди». */
const orderOnly = ({ target }: Ask) => target === 'phone';

export function findDrop(ask: Ask): Drop {
  const { board, page, device, id, box, x, y } = ask;
  const parent = id ? parentOf(page, id) : undefined;
  if (ask.block || (id !== null && !parent)) {
    const drop = between(ask);
    return id && orderOnly(ask) ? { ...drop, text: `${drop.text}, і на комп’ютері теж` } : drop;
  }

  if (parent && orderOnly(ask)) {
    if (!near(board, parent.id, x, y)) return { ...NO, text: `Лише телефон: міняється тільки порядок у «${titleOf(parent)}»` };
    const drop = into(ask, parent);
    if (drop.spot?.type !== 'in') return drop;
    return { ...drop, spot: { type: 'order', parentId: parent.id, beforeId: drop.spot.beforeId }, text: `${drop.text}, лише на телефоні` };
  }

  const hit = hitItem(ask);
  // Однакові картки: елемент живе у своїй картці, а сама картка стає лише поруч з іншими.
  const home = cardOf(page, id);
  if (home && home.card.id !== id) {
    if (!near(board, home.card.id, x, y)) return { ...NO, text: 'Картки однакові, тому елемент лишається у своїй' };
    if (!hit || !pathTo([home.card], hit.id).length) return into(ask, home.card);
  }

  if (!hit) {
    const area = board.getBoundingClientRect();
    if (x < area.left || x > area.right) return { ...NO, text: 'Тягни на сторінку' };
    return between(ask);
  }

  const sibling = home?.card.id === id && pathTo(page.items, hit.id).find((one) => home.list.children.includes(one));
  if (home && sibling) return around(ask, sibling, elementOf(board, sibling.id)!.getBoundingClientRect(), home.list);

  const rect = elementOf(board, hit.id)!.getBoundingClientRect();
  const host = parentOf(page, hit.id);

  // Список складається з карток, тому фото чи текст кладуть у найближчу картку, а не між ними.
  const list = box ? undefined : hit.list ? hit : host?.list ? host : undefined;
  const card = list && closest(kidsOf(ask, list).filter((kid) => kid.item.kind === 'box'), x, y);
  if (card) return into(ask, card.item);

  if (hit.kind === 'box') {
    if (!host) {
      const seam = y < rect.top + 8 || y > rect.bottom - 8;
      return seam && box ? between(ask) : into(ask, hit);
    }
    // Вузька смужка по краю контейнера означає «поруч», решта — «усередину». Під палець вона ширша.
    const edge = Math.min(device === 'phone' ? 26 : 11, rect.width * 0.12, rect.height * 0.25);
    const outer = x < rect.left + edge || x > rect.right - edge || y < rect.top + edge || y > rect.bottom - edge;
    if (!outer) return into(ask, hit);
  }
  return host ? around(ask, hit, rect, host) : into(ask, hit);
}

/** Чи курсор над елементом або зовсім поруч із ним. */
function near(board: HTMLElement, id: string, x: number, y: number): boolean {
  const area = elementOf(board, id)?.getBoundingClientRect();
  const away = 30;
  return area !== undefined && x > area.left - away && x < area.right + away && y > area.top - away && y < area.bottom + away;
}

/** Куди стане новий елемент без перетягування: усередину вибраного контейнера або після вибраного елемента. */
export function spotFor(page: Page, selected: string | null, part: Part | null, device: Device): { spot: Spot; text: string } {
  const item = find(page, selected);
  if (!item) return { spot: { type: 'in', parentId: null, beforeId: page.items.find((one) => one.role === 'footer')?.id ?? null }, text: 'Стане окремим блоком унизу сторінки' };
  // Список складається з карток, тому решту ставимо після нього.
  const inside = item.kind === 'box' && !(item.list && part && part.id !== 'card' && part.id !== 'box');
  if (inside) return { spot: { type: 'in', parentId: item.id, beforeId: null }, text: `Стане в «${titleOf(item)}»${item.children.length ? ', останнім' : ''}` };
  const parent = parentOf(page, item.id);
  const list = parent ? ordered(parent, device) : page.items;
  return { spot: { type: 'in', parentId: parent?.id ?? null, beforeId: list[list.findIndex((one) => one.id === item.id) + 1]?.id ?? null }, text: `Стане після «${titleOf(item)}»` };
}

function hitItem({ board, page, device, id, x, y }: Ask): Item | undefined {
  for (const element of document.elementsFromPoint(x, y)) {
    if (!board.contains(element)) continue;
    const near = element.closest<HTMLElement>('[data-id]');
    if (!near || !board.contains(near)) continue;
    const path = pathTo(page.items, near.dataset.id!);
    const item = path.at(-1);
    if (!item || path.some((one) => one.id === id)) continue;
    // Закріплений поверх елемент не стоїть у порядку, тож не може бути сусідом.
    if (isOver(item, device) && item.kind !== 'box') continue;
    return item;
  }
  return undefined;
}

function kidsOf({ board, device, id }: Ask, parent: Item): Kid[] {
  return ordered(parent, device).flatMap((item) => {
    if (item.id === id || isOver(item, device)) return [];
    const element = elementOf(board, item.id);
    return element ? [{ item, rect: element.getBoundingClientRect() }] : [];
  });
}

/** Хто найближче до курсора. Відстань угору й униз важить більше: спершу шукаємо у своєму рядку. */
function closest(kids: Kid[], x: number, y: number): Kid | undefined {
  const distance = ({ rect }: Kid) => Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom) * 2);
  return kids.reduce<Kid | undefined>((best, kid) => (best && distance(best) <= distance(kid) ? best : kid), undefined);
}

/** Між блоками сторінки. */
function between(ask: Ask): Drop {
  const { board, page, id, y } = ask;
  const blocks = page.items.flatMap((item) => {
    const element = item.id === id ? null : elementOf(board, item.id);
    return element ? [{ item, rect: element.getBoundingClientRect() }] : [];
  });
  const at = blocks.findIndex(({ rect }) => rect.top + rect.height / 2 > y);
  const index = at === -1 ? blocks.length : at;
  const area = board.getBoundingClientRect();
  const before = blocks[index];
  const after = blocks[index - 1];
  const top = before && after ? (before.rect.top + after.rect.bottom) / 2 : (before?.rect.top ?? after?.rect.bottom ?? area.top);
  return {
    spot: { type: 'in', parentId: null, beforeId: before?.item.id ?? null },
    line: { left: area.left, top: top - 2, width: area.width, height: 4 },
    area: null,
    hostId: null,
    text: after ? `Окремим блоком після «${titleOf(after.item)}»` : 'Окремим блоком на початку',
  };
}

/** Усередину контейнера: між його елементами, найближче до курсора. */
function into(ask: Ask, parent: Item): Drop {
  const { board, device, x, y } = ask;
  const element = elementOf(board, parent.id);
  if (!element) return { ...NO, text: 'Тут місця немає' };
  const kids = kidsOf(ask, parent);
  const flow = flowOf(parent, device);
  const base = { hostId: parent.id, area: null };

  if (!kids.length) {
    return {
      ...base,
      spot: { type: 'in', parentId: parent.id, beforeId: null },
      line: null,
      area: contentRect(element),
      text: `У «${titleOf(parent)}»`,
    };
  }

  if (flow === 'column') {
    // Праворуч від короткого тексту теж «збоку», хоча там порожньо.
    const level = kids.find(({ rect }) => y > rect.top + rect.height * 0.2 && y < rect.bottom - rect.height * 0.2);
    if (level && !orderOnly(ask) && !parent.list && (x > level.rect.right + 6 || x < level.rect.left - 6)) {
      const inner = contentRect(element);
      const gap = x > level.rect.right ? x - level.rect.right : level.rect.left - x;
      if (gap < 40 || (x > inner.left && x < inner.left + inner.width)) return beside(level, x > level.rect.right ? 'after' : 'before', 'row', parent);
    }
    const at = kids.findIndex(({ rect }) => rect.top + rect.height / 2 > y);
    return among(parent, element, kids, at === -1 ? kids.length : at, 'column');
  }

  const nearest = kids.indexOf(closest(kids, x, y)!);
  const { rect } = kids[nearest]!;
  return among(parent, element, kids, x < rect.left + rect.width / 2 ? nearest : nearest + 1, 'row', nearest);
}

function among(parent: Item, element: HTMLElement, kids: Kid[], index: number, axis: 'row' | 'column', near?: number): Drop {
  const before = kids[index];
  const after = kids[index - 1];
  const inner = contentRect(element);
  let line: Rect;
  if (axis === 'column') {
    const top = before && after ? (before.rect.top + after.rect.bottom) / 2 : before ? before.rect.top - 5 : after!.rect.bottom + 5;
    line = { left: inner.left, top: top - 2, width: inner.width, height: 4 };
  } else {
    const side = kids[near ?? 0]!;
    const sameRow = before && after && after.rect.right <= before.rect.left + 1;
    const left = sameRow ? (before.rect.left + after.rect.right) / 2 : side === before ? side.rect.left - 5 : side.rect.right + 5;
    line = { left: left - 2, top: side.rect.top, width: 4, height: side.rect.height };
  }
  return {
    spot: { type: 'in', parentId: parent.id, beforeId: before?.item.id ?? null },
    line,
    area: null,
    hostId: parent.id,
    text: after ? `У «${titleOf(parent)}», після «${titleOf(after.item)}»` : `У «${titleOf(parent)}», першим`,
  };
}

function beside(kid: Kid, side: 'before' | 'after', mode: 'row' | 'column', parent: Item): Drop {
  const { rect, item } = kid;
  const line =
    mode === 'row'
      ? { left: (side === 'before' ? rect.left - 6 : rect.right + 6) - 2, top: rect.top - 3, width: 4, height: rect.height + 6 }
      : { left: rect.left, top: (side === 'before' ? rect.top - 5 : rect.bottom + 5) - 2, width: rect.width, height: 4 };
  return {
    spot: { type: 'beside', targetId: item.id, side, mode },
    line,
    area: null,
    hostId: parent.id,
    text: mode === 'row' ? `Поруч із «${titleOf(item)}», вийде ряд` : `${side === 'before' ? 'Над' : 'Під'} «${titleOf(item)}», вийде стовпчик`,
  };
}

/** Біля конкретного елемента: над, під або збоку. */
function around(ask: Ask, hit: Item, rect: DOMRect, host: Item): Drop {
  const { board, device, x, y } = ask;
  const kids = kidsOf(ask, host);
  const index = kids.findIndex((kid) => kid.item.id === hit.id);
  const element = elementOf(board, host.id)!;
  if (index === -1) return into(ask, host);
  const flow = flowOf(host, device);
  const kid = { item: hit, rect };
  const canWrap = !orderOnly(ask) && host.role !== 'header' && !host.list;

  if (flow === 'column') {
    const zone = Math.min(56, Math.max(10, rect.width * 0.2));
    if (canWrap && x < rect.left + zone && hit.kind !== 'line') return beside(kid, 'before', 'row', host);
    if (canWrap && x > rect.right - zone && hit.kind !== 'line') return beside(kid, 'after', 'row', host);
    return among(host, element, kids, y < rect.top + rect.height / 2 ? index : index + 1, 'column');
  }
  const zone = rect.height > 40 ? Math.min(36, rect.height * 0.22) : 0;
  if (canWrap && flow === 'row') {
    if (y < rect.top + zone) return beside(kid, 'before', 'column', host);
    if (y > rect.bottom - zone) return beside(kid, 'after', 'column', host);
  }
  return among(host, element, kids, x < rect.left + rect.width / 2 ? index : index + 1, 'row', index);
}
