// Куди стане елемент, який тягнуть. Рахуємо за тим, що справді видно на полотні.

import { find, parentOf, pathTo, type Spot } from '../core/actions.ts';
import { flowOf, isOver, ordered, type Device, type Item, type Kind, type Page } from '../core/model.ts';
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
  /** Що тягнуть: наявний елемент або новий із панелі. */
  id: string | null;
  kind: Kind;
  x: number;
  y: number;
}

const NO: Omit<Drop, 'text'> = { spot: null, line: null, area: null, hostId: null };

export function findDrop(ask: Ask): Drop {
  const { board, page, device, id, kind, x, y } = ask;
  const parent = id ? parentOf(page, id) : undefined;
  const isBlock = id !== null && !parent;

  if (device === 'phone' && id) {
    if (!parent) return { ...NO, text: 'Порядок блоків міняй на комп’ютері' };
    const area = elementOf(board, parent.id)?.getBoundingClientRect();
    const away = 30;
    if (!area || x < area.left - away || x > area.right + away || y < area.top - away || y > area.bottom + away) {
      return { ...NO, text: `На телефоні міняється лише порядок у «${titleOf(parent)}»` };
    }
    const drop = into(ask, parent);
    if (drop.spot?.type !== 'in') return drop;
    return { ...drop, spot: { type: 'order', parentId: parent.id, beforeId: drop.spot.beforeId }, text: `${drop.text}, лише на телефоні` };
  }

  if (isBlock) return between(ask);

  const hit = hitItem(ask);
  if (!hit) {
    const area = board.getBoundingClientRect();
    if (x < area.left || x > area.right) return { ...NO, text: 'Тягни на сторінку' };
    return between(ask);
  }

  const rect = elementOf(board, hit.id)!.getBoundingClientRect();
  const host = parentOf(page, hit.id);

  if (hit.kind === 'box') {
    if (!host) {
      const near = y < rect.top + 8 || y > rect.bottom - 8;
      return near && kind === 'box' ? between(ask) : into(ask, hit);
    }
    // Вузька смужка по краю контейнера означає «поруч», решта — «усередину».
    const edge = Math.min(11, rect.width * 0.12, rect.height * 0.2);
    const outer = x < rect.left + edge || x > rect.right - edge || y < rect.top + edge || y > rect.bottom - edge;
    if (!outer) return into(ask, hit);
  }
  return host ? around(ask, hit, rect, host) : into(ask, hit);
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
    if (level && device === 'desktop' && (x > level.rect.right + 6 || x < level.rect.left - 6)) {
      const inner = contentRect(element);
      if (x > inner.left && x < inner.left + inner.width) return beside(level, x > level.rect.right ? 'after' : 'before', 'row', parent);
    }
    const at = kids.findIndex(({ rect }) => rect.top + rect.height / 2 > y);
    return among(parent, element, kids, at === -1 ? kids.length : at, 'column');
  }

  const distance = ({ rect }: Kid) =>
    Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom) * 2);
  let nearest = 0;
  kids.forEach((kid, index) => {
    if (distance(kid) < distance(kids[nearest]!)) nearest = index;
  });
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
  const canWrap = device === 'desktop' && host.role !== 'header';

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

/** Що вибере натискання: спершу вся річ, далі на рівень глибше, сусід — одразу. */
export function pickId(page: Page, hitId: string, selected: string | null): string {
  const path = pathTo(page.items, hitId).map((item) => item.id);
  const at = selected ? path.indexOf(selected) : -1;
  if (at !== -1) return path[Math.min(at + 1, path.length - 1)]!;
  const chosen = selected && find(page, selected) ? pathTo(page.items, selected).map((item) => item.id) : [];
  let same = 0;
  while (same < path.length && path[same] === chosen[same]) same += 1;
  return path[Math.min(same, path.length - 1)]!;
}
