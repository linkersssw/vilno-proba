// Ядро: з чого складається сторінка. Нічого не знає про редактор.

export type Device = 'desktop' | 'phone';
export type Kind = 'box' | 'text' | 'photo' | 'button' | 'badge' | 'line';

export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Mode = 'column' | 'row' | 'grid';
export type Width = 'auto' | '1/4' | '1/3' | '1/2' | '2/3' | '3/4' | 'full';
export type Side = 'start' | 'center' | 'end';

/** Куди прикріплено елемент «Поверх» і на скільки кроків його зсунуто. */
export interface Over {
  x: Side;
  y: Side;
  dx: number;
  dy: number;
}

/** Розташування. Перша половина — для вмісту контейнера, друга — для самого елемента. */
export interface Place {
  mode: Mode;
  pad: Step;
  gap: Step;
  /** Упоперек: у стовпчику це ліво й право, у ряді — верх і низ. */
  align: Side | 'stretch';
  /** Уздовж: у стовпчику верх і низ, у ряді — ліво й право. */
  along: Side;
  height: 'auto' | 'half' | 'full';
  inner: 'narrow' | 'normal' | 'wide';
  /** Як вміст стоїть на телефоні. «auto» вирішує сам. */
  phoneFlow: 'auto' | 'column' | 'two' | 'row';

  width: Width;
  /** Колонки й рядки, коли елемент лежить у сітці. */
  span: number;
  rows: number;
  before: 'none' | 'some' | 'more' | 'edge';
  over: Over | null;
  overOnPhone: 'keep' | 'flow';
  /** «auto»: у шапці посилання йдуть у меню, решта на виду. */
  onPhone: 'auto' | 'show' | 'menu' | 'hide';
  sticky: boolean;
}

export interface Look {
  text: 'huge' | 'title' | 'heading' | 'lead' | 'body' | 'small';
  color: 'auto' | 'muted' | 'accent';
  fill: 'none' | 'base' | 'soft' | 'card' | 'accent' | 'dark' | 'glow' | 'photo';
  shade: 'none' | 'some' | 'strong';
  corners: 'none' | 'site' | 'round';
  shadow: 'none' | 'soft' | 'strong';
  button: 'filled' | 'outline' | 'plain';
  ratio: 'free' | 'wide' | 'square' | 'tall';
  tilt: -1 | 0 | 1;
}

export interface Content {
  text?: string;
  photo?: string;
  /** Блок, до якого веде посилання. */
  to?: string;
}

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  role: 'plain' | 'header' | 'footer';
  /** Контейнер, який редактор створив сам, щоб поставити два елементи поруч. */
  made?: boolean;
  content: Content;
  place: Place;
  look: Look;
  /** Лише відмінності телефону. Усе інше він бере з комп’ютера. */
  phone: { place?: Partial<Place>; look?: Partial<Look>; order?: string[] };
  children: Item[];
}

export interface SiteLook {
  palette: string;
  fonts: string;
  corners: string;
}

export interface Page {
  site: SiteLook;
  items: Item[];
}

const PLACE: Place = {
  mode: 'column',
  pad: 0,
  gap: 2,
  align: 'start',
  along: 'start',
  height: 'auto',
  inner: 'normal',
  phoneFlow: 'auto',
  width: 'auto',
  span: 4,
  rows: 1,
  before: 'none',
  over: null,
  overOnPhone: 'keep',
  onPhone: 'auto',
  sticky: false,
};

const LOOK: Look = {
  text: 'body',
  color: 'auto',
  fill: 'none',
  shade: 'none',
  corners: 'none',
  shadow: 'none',
  button: 'filled',
  ratio: 'free',
  tilt: 0,
};

export const KIND_NAME: Record<Kind, string> = {
  box: 'Контейнер',
  text: 'Текст',
  photo: 'Фото',
  button: 'Кнопка',
  badge: 'Наліпка',
  line: 'Лінія',
};

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}`;
}

export interface Draft {
  id?: string;
  name?: string;
  role?: Item['role'];
  made?: boolean;
  content?: Content;
  place?: Partial<Place>;
  look?: Partial<Look>;
  phone?: Item['phone'];
  children?: Item[];
}

export function make(kind: Kind, draft: Draft = {}): Item {
  return {
    id: draft.id ?? newId(),
    kind,
    name: draft.name ?? KIND_NAME[kind],
    role: draft.role ?? 'plain',
    ...(draft.made ? { made: true } : {}),
    content: draft.content ?? {},
    place: { ...PLACE, ...(kind === 'box' || kind === 'photo' || kind === 'line' ? { width: 'full' as const } : {}), ...draft.place },
    look: { ...LOOK, ...draft.look },
    phone: draft.phone ?? {},
    children: draft.children ?? [],
  };
}

/** Новий елемент із панелі «Додати». */
export function fresh(kind: Kind): Item {
  switch (kind) {
    case 'box':
      return make('box', { place: { pad: 3, gap: 2 }, look: { fill: 'soft', corners: 'site' } });
    case 'text':
      return make('text', { content: { text: 'Новий текст' } });
    case 'photo':
      return make('photo', { content: { photo: 'trio' }, look: { ratio: 'wide', corners: 'site' } });
    case 'button':
      return make('button', { content: { text: 'Кнопка' } });
    case 'badge':
      return make('badge', { content: { text: 'Новинка' }, look: { fill: 'accent' } });
    case 'line':
      return make('line');
  }
}

/** Елемент таким, яким його видно на пристрої: комп’ютер плюс відмінності телефону. */
export function seen(item: Item, device: Device): { place: Place; look: Look } {
  if (device === 'desktop') return { place: item.place, look: item.look };
  return {
    place: { ...item.place, ...item.phone.place },
    look: { ...item.look, ...item.phone.look },
  };
}

export function isOver(item: Item, device: Device): boolean {
  const { place } = seen(item, device);
  return place.over !== null && !(device === 'phone' && place.overOnPhone === 'flow');
}

/** Діти в тому порядку, у якому вони стоять на пристрої. */
export function ordered(item: Item, device: Device): Item[] {
  const order = item.phone.order;
  if (device === 'desktop' || !order) return item.children;
  const rank = (child: Item) => {
    const at = order.indexOf(child.id);
    // Доданий пізніше елемент стає після свого сусіда з комп’ютера, а не губиться.
    return at === -1 ? item.children.indexOf(child) + 0.5 : at;
  };
  return [...item.children].sort((a, b) => rank(a) - rank(b));
}

/** Де елемент шапки стоїть на телефоні. Перший (назва) і кнопки лишаються на виду. */
export function headerSpot(header: Item, child: Item): 'show' | 'menu' | 'hide' {
  if (child.place.onPhone !== 'auto') return child.place.onPhone;
  const first = header.children[0]?.id === child.id;
  return first || child.kind === 'button' || child.kind === 'photo' ? 'show' : 'menu';
}

/** Як контейнер ставить вміст на пристрої. На телефоні великі частини стають одна під одну. */
export function flowOf(item: Item, device: Device): Mode | 'two' {
  const { place } = seen(item, device);
  if (device === 'desktop' || item.role === 'header') return place.mode;
  if (place.mode === 'column') return 'column';
  if (place.phoneFlow !== 'auto') return place.phoneFlow;
  if (place.mode === 'grid') return 'column';
  // Ряд із самих дрібниць (ціна й кнопка) лишається рядом: він і так вміщується.
  const big = item.children.some(
    (child) =>
      !isOver(child, 'phone') &&
      (child.kind === 'box' || child.kind === 'photo' || child.place.width !== 'auto' || (child.kind === 'text' && (child.look.text === 'huge' || child.look.text === 'title'))),
  );
  return big ? 'column' : 'row';
}
