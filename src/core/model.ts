// Ядро: з чого складається сторінка. Нічого не знає про редактор.

export type Device = 'desktop' | 'phone';
/** Кому дістанеться зміна: комп’ютеру (телефон її успадкує), лише телефону чи обом одразу. */
export type Target = 'desktop' | 'phone' | 'both';
export type Kind = 'box' | 'text' | 'photo' | 'button' | 'badge' | 'line';

export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Mode = 'column' | 'row' | 'grid';
/** Як вміст стоїть насправді. «По дві» буває лише на телефоні. */
export type Flow = Mode | 'two';
export type Width = 'auto' | '1/4' | '1/3' | '1/2' | '2/3' | '3/4' | 'full';
export type Side = 'start' | 'center' | 'end';

/** Куди прикріплено елемент «Поверх» і на скільки кроків його зсунуто. */
export interface Over {
  x: Side;
  y: Side;
  dx: number;
  dy: number;
}

/** Далі ніж на стільки кроків не зсуваємо: елемент відірвався б від свого місця. */
const FAR = 12;
const near = (steps: number) => Math.max(-FAR, Math.min(FAR, steps));

/** Зсуває закріплений елемент на кілька кроків, але не далі межі. */
export const nudge = (over: Over, dx: number, dy: number): Over => ({ ...over, dx: near(over.dx + dx), dy: near(over.dy + dy) });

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
  /** Свій край упоперек. «auto» бере його в контейнера. */
  side: 'auto' | Side;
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
  /** Яку частину обрізаного фото лишити на виду. */
  focusX: Side;
  focusY: Side;
  tilt: -1 | 0 | 1;
}

export interface Content {
  text?: string;
  photo?: string;
  /** Що на фото: для тих, хто не бачить, і для пошуку. */
  alt?: string;
  /** Блок, до якого веде посилання. */
  to?: string;
  /** Або адреса назовні так, як її вписала людина: сайт, телефон, пошта. */
  href?: string;
  /** Не показувати саме тут: у списку однакових карток наліпка може бути лише в однієї. */
  off?: boolean;
}

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  role: 'plain' | 'header' | 'footer';
  /** Контейнер, який редактор створив сам, щоб поставити два елементи поруч. */
  made?: boolean;
  /** Діти цього контейнера — однакові картки. Як це працює, описано в list.ts. */
  list?: boolean;
  /** Місце в картці, спільне для всіх карток списку. Порожнє — ним служить id. */
  slot?: string;
  /** Виділена картка: тло, кути й тінь у неї свої. */
  apart?: boolean;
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
  side: 'auto',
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
  focusX: 'center',
  focusY: 'center',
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

/** Чи займає елемент місце серед сусідів: закріплений поверх і схований не займають. */
export function inFlow(item: Item, device: Device): boolean {
  return !item.content.off && !isOver(item, device) && !(device === 'phone' && seen(item, device).place.onPhone === 'hide');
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
  const { onPhone } = seen(child, 'phone').place;
  if (onPhone !== 'auto') return onPhone;
  const first = header.children[0]?.id === child.id;
  return first || child.kind === 'button' || child.kind === 'photo' ? 'show' : 'menu';
}

/** З якої довжини рядка тексту в ряду вже потрібна своя частина місця. */
const LONG: Record<Look['text'], number> = { huge: 14, title: 20, heading: 30, lead: 40, body: 44, small: 52 };

const isLong = (item: Item) =>
  item.kind === 'text' && Math.max(...(item.content.text ?? '').split('\n').map((line) => line.length)) > LONG[item.look.text];

/** Як контейнер ставить вміст на пристрої. На телефоні великі частини стають одна під одну. */
export function flowOf(item: Item, device: Device): Flow {
  const { place } = seen(item, device);
  if (device === 'desktop' || item.role === 'header') return place.mode;
  if (place.phoneFlow !== 'auto') return place.phoneFlow;
  if (place.mode !== 'row') return 'column';
  // Ряд із самих дрібниць (ціна й кнопка) лишається рядом: він і так вміщується.
  const big = item.children.some(
    (child) =>
      inFlow(child, 'phone') &&
      (child.kind === 'box' || child.kind === 'photo' || child.place.width !== 'auto' || isLong(child) || (child.kind === 'text' && (child.look.text === 'huge' || child.look.text === 'title'))),
  );
  return big ? 'column' : 'row';
}

/** Яку ширину елемент має насправді. «share» — ділить із сусідами вільне місце ряду. */
export function widthOf(item: Item, flow: Flow, device: Device): Width | 'share' {
  const { width } = seen(item, device).place;
  if (flow === 'grid') return 'full';
  if (flow === 'two') return item.phone.place?.width === 'full' ? 'full' : '1/2';
  if (flow === 'row') {
    // Довгий текст і фото «за вмістом» перекинули б сусіда на новий рядок, тому теж діляться.
    const greedy = width === 'auto' && (isLong(item) || (device === 'phone' && item.kind === 'photo'));
    return width === 'full' || greedy ? 'share' : width;
  }
  // Третина з комп’ютера на телефоні завузька, тож стає всією шириною, доки там не вибрали свою.
  return device === 'phone' && width !== 'auto' && !item.phone.place?.width ? 'full' : width;
}
