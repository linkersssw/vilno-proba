// Читання збереженого сайту. Він міг бути зі старої версії або з файлу, який хтось правив,
// тому беремо лише те, що редактор розуміє, а решту замінюємо звичайним.

import { make, newId, nudge, type Content, type Item, type Look, type Page, type Place } from './model.ts';

type Check<T> = (value: unknown) => value is T;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText: Check<string> = (value) => typeof value === 'string';
const isFlag: Check<boolean> = (value) => typeof value === 'boolean';
const oneOf = <const T,>(...allowed: T[]): Check<T> => (value): value is T => allowed.includes(value as T);
const whole = (from: number, to: number): Check<number> => (value): value is number => Number.isInteger(value) && Number(value) >= from && Number(value) <= to;

const SIDE = oneOf('start', 'center', 'end');
const STEP = oneOf(0, 1, 2, 3, 4, 5, 6);

const PLACE: { [K in keyof Place]: Check<Place[K]> } = {
  mode: oneOf('column', 'row', 'grid'),
  pad: STEP,
  gap: STEP,
  align: oneOf('start', 'center', 'end', 'stretch'),
  along: SIDE,
  height: oneOf('auto', 'half', 'full'),
  inner: oneOf('narrow', 'normal', 'wide'),
  phoneFlow: oneOf('auto', 'column', 'two', 'row'),
  width: oneOf('auto', '1/4', '1/3', '1/2', '2/3', '3/4', 'full'),
  side: oneOf('auto', 'start', 'center', 'end'),
  span: whole(1, 12),
  rows: whole(1, 6),
  before: oneOf('none', 'some', 'more', 'edge'),
  over: (value): value is Place['over'] => value === null || (isObject(value) && SIDE(value.x) && SIDE(value.y) && Number.isInteger(value.dx) && Number.isInteger(value.dy)),
  overOnPhone: oneOf('keep', 'flow'),
  onPhone: oneOf('auto', 'show', 'menu', 'hide'),
  sticky: isFlag,
};

const LOOK: { [K in keyof Look]: Check<Look[K]> } = {
  text: oneOf('huge', 'title', 'heading', 'lead', 'body', 'small'),
  color: oneOf('auto', 'muted', 'accent'),
  fill: oneOf('none', 'base', 'soft', 'card', 'accent', 'dark', 'glow', 'photo'),
  shade: oneOf('none', 'some', 'strong'),
  corners: oneOf('none', 'site', 'round'),
  shadow: oneOf('none', 'soft', 'strong'),
  button: oneOf('filled', 'outline', 'plain'),
  ratio: oneOf('free', 'wide', 'square', 'tall'),
  focusX: SIDE,
  focusY: SIDE,
  tilt: oneOf(-1, 0, 1),
};

const CONTENT: { [K in keyof Required<Content>]: Check<Required<Content>[K]> } = {
  text: isText,
  photo: isText,
  alt: isText,
  to: isText,
  href: isText,
  off: isFlag,
};

const KIND = oneOf('box', 'text', 'photo', 'button', 'badge', 'line');
const ROLE = oneOf('plain', 'header', 'footer');

/** Лишає тільки знайомі поля з допустимими значеннями. */
function known<T extends object>(checks: { [K in keyof T]: Check<T[K]> }, data: unknown): Partial<T> {
  if (!isObject(data)) return {};
  return Object.fromEntries(Object.entries(data).filter(([key, value]) => Object.hasOwn(checks, key) && checks[key as keyof T](value))) as Partial<T>;
}

function readPlace(data: unknown): Partial<Place> {
  const place = known(PLACE, data);
  // Стара версія дозволяла зсунути елемент далі, ніж тепер.
  return place.over ? { ...place, over: nudge(place.over, 0, 0) } : place;
}

function readItem(data: unknown, taken: Set<string>): Item[] {
  if (!isObject(data) || !KIND(data.kind)) return [];
  const id = isText(data.id) && data.id && !taken.has(data.id) ? data.id : newId();
  taken.add(id);
  const place = readPlace(data.place);
  const phone: Item['phone'] = {};
  if (isObject(data.phone)) {
    const { mode, ...own } = readPlace(data.phone.place);
    // Стара версія писала режим телефона сюди й сама ж його не показувала.
    if (mode && mode !== 'grid') place.phoneFlow = mode;
    const look = known(LOOK, data.phone.look);
    if (Object.keys(own).length) phone.place = own;
    if (Object.keys(look).length) phone.look = look;
    if (Array.isArray(data.phone.order)) phone.order = data.phone.order.filter(isText);
  }
  const item = make(data.kind, {
    id,
    ...(isText(data.name) ? { name: data.name } : {}),
    ...(ROLE(data.role) ? { role: data.role } : {}),
    ...(data.made === true ? { made: true } : {}),
    content: known(CONTENT, data.content) as Content,
    place,
    look: known(LOOK, data.look),
    phone,
    children: Array.isArray(data.children) && data.kind === 'box' ? data.children.flatMap((child) => readItem(child, taken)) : [],
  });
  if (data.list === true) item.list = true;
  if (data.apart === true) item.apart = true;
  if (isText(data.slot)) item.slot = data.slot;
  return [item];
}

/** Сторінка або null, якщо це взагалі не вона. */
export function readPage(data: unknown): Page | null {
  if (!isObject(data) || !isObject(data.site) || !Array.isArray(data.items)) return null;
  const taken = new Set<string>();
  const { palette, fonts, corners } = data.site;
  return {
    site: { palette: isText(palette) ? palette : '', fonts: isText(fonts) ? fonts : '', corners: isText(corners) ? corners : '' },
    // На самій сторінці лежать лише блоки: на цьому тримаються відступи й перетягування.
    items: data.items.flatMap((one) => readItem(one, taken)).map((item) => (item.kind === 'box' && !item.made ? item : make('box', { name: 'Блок', place: { pad: 5 }, children: [item] }))),
  };
}
