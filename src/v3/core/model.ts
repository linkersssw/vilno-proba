import { icons } from './icons';

/**
 * Сторінка — це дерево з п’яти простих елементів. Усе складніше (картка, прайс, відгук, меню)
 * збирають із них групами, тому нового виду елемента для цього не треба.
 */
export type Layout = 'column' | 'row' | 'grid' | 'zones' | 'columns' | 'free';
export const zones = ['start', 'center', 'end'] as const;
export type Zone = typeof zones[number];
export type Align = 'start' | 'center' | 'end' | 'between';
export type VAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type Tone = 'page' | 'tint' | 'accent' | 'dark';
/** Кроки шкали, а не пікселі: скільки це насправді, вирішує тема й ширина екрана. */
export type Step = 0 | 1 | 2 | 3 | 4;
export type Interaction = 'lift' | 'shrink' | 'grow' | 'shadow';
export type Corner = 'none' | 's' | 'm' | 'l' | 'full';

export type Small = 's' | 'm' | 'l' | 'xl';
export const smallSizes: Record<Small, number> = { s: 32, m: 56, l: 96, xl: 160 };

/** Вигляд. Усе необов’язкове: чого немає, те вирішує система. */
export interface Look {
  layout?: Layout;
  /** Зони належать секції, але не потребують вузлів у дереві. */
  zone?: Zone;
  cell?: number;
  phoneMax?: 560 | 640 | 720;
  tabletMax?: 900 | 960 | 1080;
  tabletCols?: 1 | 2 | 3 | 4;
  fixed?: 's' | 'm' | 'l';
  /** Кнопки поряд у стовпчику. */
  inline?: boolean;
  gradient?: string;
  weight?: 'regular' | 'bold';
  leading?: 'tight' | 'normal' | 'loose';
  tracking?: 'tight' | 'normal' | 'wide';
  hover?: Interaction;
  press?: Interaction;
  hoverFill?: string;
  pressFill?: string;
  entrance?: 'fade' | 'rise' | 'zoom';
  speed?: 'slow' | 'fast';
  /** Частки стовпчиків: [1, 2] — другий удвічі ширший. */
  cols?: number[];
  gap?: Step;
  pad?: Step;
  /** Відступ з окремого боку. Немає — діє pad. */
  padTop?: Step;
  padBottom?: Step;
  padSide?: Step;
  /** Додаткове місце над і під елементом, крім відстані в групі. Лише додає, тому сусіди не налізуть один на одного. */
  above?: Step;
  below?: Step;
  align?: Align;
  valign?: VAlign;
  reverse?: boolean;
  /** Рядок не переносить те, що не вмістилося, а стискає. */
  keep?: boolean;
  tone?: Tone;
  /** Власний колір тла, #rrggbb. Якщо він є, tone не діє. */
  fill?: string;
  /** Власні кольори. Без них елемент підлаштовується під тему й найближче тло. */
  ink?: string;
  edgeColor?: string;
  underlineColor?: string;
  underline?: boolean;
  /** Непрозорість лише тла кнопки у відсотках. */
  opacity?: number;
  font?: FontKey;
  shadow?: boolean;
  /** Меню шапки на вузькому екрані. */
  menu?: boolean;
  menuFill?: string;
  menuInk?: string;
  border?: boolean | 'thick';
  stroke?: 'ink' | 'accent';
  /** Немає — кути беруться з теми. */
  round?: Corner;
  /** Лінія під секцією. */
  divider?: boolean;
  /** Секція лишається вгорі екрана, поки сторінку гортають. */
  stick?: boolean;
  /** Ширина вмісту секції. */
  width?: 'narrow' | 'normal' | 'wide' | 'full';
  height?: 'half' | 'screen';
  /** Ширина: частка місця, за вмістом чи вся. Літерами — маленькі фото, які не ростуть разом з екраном. */
  size?: 25 | 50 | 75 | 'fit' | 'full' | Small;
  textSize?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  color?: 'muted' | 'accent';
  ratio?: 'square' | 'wide' | 'landscape' | 'portrait';
  button?: 'outline' | 'link' | 'soft';
  /** Значок на кольоровій плашці. */
  plate?: boolean;
  hidden?: boolean;
}

export interface Run { text: string; bold?: true; italic?: true; link?: string }
export type Role = 'title' | 'heading' | 'subheading' | 'body' | 'small';

/** null зберігає вибір «Уся», «За вмістом» чи «Своя». Відсутній ключ успадковує значення комп’ютера. */
export const naturalOnPhone = ['size', 'height', 'ratio', 'fixed'] as const;
export const padSides = ['padTop', 'padBottom', 'padSide'] as const;
type Natural = typeof naturalOnPhone[number];
type PhoneLook = Omit<Look, Natural> & { [K in Natural]?: Look[K] | null };

interface Base {
  id: string;
  /** Назва для власника. Відвідувач її не бачить. */
  name?: string;
  locked?: boolean;
  component?: string;
  look: Look;
  /** Лише те, що на телефоні інакше. */
  phone?: PhoneLook;
}
export interface BoxNode extends Base { kind: 'box'; children: string[]; photo?: string }
export interface TextNode extends Base { kind: 'text'; role: Role; list?: 'bullet' | 'number' | 'check'; runs: Run[] }
export interface Slide { src: string; alt: string; focus: [number, number] }
export interface ImageNode extends Base, Slide {
  kind: 'image';
  link: string;
  /** Перше фото залишається на місці, як у старих сторінках. */
  slides?: Slide[];
  effect?: 'fade' | 'slide' | 'zoom';
  seconds?: 0 | 3 | 5 | 7;
  indicator?: 'dots' | 'count' | 'none';
  arrows?: boolean;
}
export const photosOf = ({ src, alt, focus, slides }: ImageNode): Slide[] => [{ src, alt, focus }, ...slides ?? []];
/** Значок — це фото, намальоване кольором теми: «icon:назва» замість номера фото. */
export const iconOf = (node: Pick<ImageNode, 'src'>) => (node.src.startsWith('icon:') && Object.hasOwn(icons, node.src.slice(5)) ? icons[node.src.slice(5)] : undefined);
export interface ButtonNode extends Base { kind: 'button'; label: string; link: string }
export interface LineNode extends Base { kind: 'line' }
export type Node = BoxNode | TextNode | ImageNode | ButtonNode | LineNode;
export type Kind = Node['kind'];

export type FontKey = 'fixel' | 'georgia' | 'palatino' | 'system' | 'mono';
export interface Theme {
  bg: string; tint: string; ink: string; accent: string;
  heading: FontKey; body: FontKey; bold: boolean;
  round: 0 | 1 | 2 | 3;
  space: 0 | 1 | 2;
  size: 0 | 1 | 2;
}

/** Вузли лежать пласким переліком, а не один в одному: знайти чи перенести будь-який — одна дія. */
export interface Page { version: 1; title: string; theme: Theme; nodes: Record<string, Node> }

export const ROOT = 'root';
export const newId = () => 'n' + crypto.randomUUID().replaceAll('-', '').slice(0, 9);

/** Дерево без номерів. Таким воно буває в готових наборах, прикладах і буфері обміну. */
type Bare<T> = T extends Node ? Omit<T, 'id' | 'children'> : never;
export interface Tree { node: Bare<Node>; children: Tree[]; /** Ім’я, на яке посилаються «#ім’я» всередині цього ж дерева. */ key?: string }

export const box = (look: Look = {}, ...children: Tree[]): Tree => ({ node: { kind: 'box', look }, children });
export const text = (role: Role, value = '', look: Look = {}): Tree => ({ node: { kind: 'text', role, look, runs: value ? [{ text: value }] : [] }, children: [] });
export const image = (src = '', look: Look = {}): Tree => ({ node: { kind: 'image', src, alt: '', focus: [50, 50], link: '', look }, children: [] });
export const button = (label = '', link = '', look: Look = {}): Tree => ({ node: { kind: 'button', label, link, look }, children: [] });
export const line = (): Tree => ({ node: { kind: 'line', look: {} }, children: [] });

/** Значок можна додати окремо, а зберігається він як звичайне зображення. */
export type ElementKind = Kind | 'icon' | 'heading' | 'logo' | 'link';
export const elements: Record<ElementKind, { name: string; hint: string; make: () => Tree }> = {
  heading: { name: 'Заголовок', hint: 'Заголовок секції', make: () => text('heading') },
  text: { name: 'Текст', hint: 'Заголовок, абзац, перелік', make: () => text('body') },
  image: { name: 'Фото', hint: 'Будь-яка картинка', make: () => image() },
  logo: { name: 'Логотип', hint: 'Невелике фото для логотипа', make: () => ({ node: { ...image('', { size: 'm', round: 'none' }).node, name: 'Логотип' }, children: [] }) },
  icon: { name: 'Значок', hint: 'Вибрати значок з бібліотеки', make: () => image('icon:star', { color: 'accent' }) },
  button: { name: 'Кнопка', hint: 'Веде куди скажете', make: () => button('Кнопка') },
  link: { name: 'Посилання', hint: 'Текстове посилання', make: () => button('Посилання', '', { button: 'link' }) },
  line: { name: 'Лінія', hint: 'Відділити одне від одного', make: line },
  box: { name: 'Група', hint: 'Тримає кілька елементів разом', make: () => box({ layout: 'column' }) },
};

export const roles: Record<Role, string> = { title: 'Головний заголовок', heading: 'Заголовок', subheading: 'Підзаголовок', body: 'Звичайний текст', small: 'Дрібний текст' };

/** Код кольору пишуть по-різному: з «#» і без, коротко й повністю. Зберігаємо завжди однаково. */
export function hex(raw: unknown): string | undefined {
  const code = typeof raw === 'string' ? raw.trim().replace(/^#/, '').toLowerCase() : '';
  if (/^[0-9a-f]{6}$/.test(code)) return `#${code}`;
  return /^[0-9a-f]{3}$/.test(code) ? `#${[...code].map(part => part + part).join('')}` : undefined;
}

export const plain = (runs: Run[]) => runs.map(run => run.text).join('');

const elementName = (node: Exclude<Node, BoxNode>) => (node.kind === 'image' && iconOf(node) ? 'Значок' : elements[node.kind].name);
const groupNames: Record<Layout, string> = { free: 'Вільне розміщення', zones: 'Зони', columns: 'Колонки', column: 'Група', row: 'Рядок', grid: 'Сітка' };

function isSection(page: Page, id: string) {
  const root = page.nodes[ROOT];
  return root?.kind === 'box' && root.children.includes(id);
}

/** У старих шапках ще немає позначки меню. Впізнаємо рядок «назва + група посилань». */
export function headerParts(page: Page, section: Node | undefined) {
  if (section?.kind !== 'box' || !isSection(page, section.id)) return;
  if (hasZones(section.look)) return;
  const row = page.nodes[section.children[0]!];
  if (row?.kind !== 'box' || row.children.length !== 2) return;
  const nav = page.nodes[row.children[1]!];
  if (nav?.kind !== 'box') return;
  if (section.look.menu === undefined && !(row.look.layout === 'row' && row.look.align === 'between'
    && nav.children.length && nav.look.layout === 'row' && (section.look.stick || section.look.pad === 1)
    && nav.children.every(id => page.nodes[id]?.kind === 'button'))) return;
  const enabled = section.look.menu !== false && !lookOn(nav, 'phone').hidden
    && nav.children.some(id => !lookOn(page.nodes[id]!, 'phone').hidden);
  return { section, row, nav, enabled };
}

/** Як назвати елемент у переліку: своя назва, інакше перші слова. Групи всередині секції — за розкладкою: слова в них ті самі. */
export function titleOf(page: Page, id: string): string {
  const node = page.nodes[id];
  if (!node) return '';
  if (node.name) return node.name;
  if (zoneMenu(page, node) || headerParts(page, node)) return 'Шапка';
  if (node.kind === 'box' && !isSection(page, id)) return groupNames[node.look.layout ?? 'column'];
  const words = wordsOf(page, node);
  if (words) return words.length > 40 ? words.slice(0, 40).trimEnd() + '…' : words;
  return node.kind === 'box' ? 'Секція' : elementName(node);
}
/** Що це таке, одним словом: «Секція», «Сітка», «Текст». Власна назва групи важливіша. */
export function kindName(page: Page, id: string): string {
  const node = page.nodes[id];
  if (!node) return '';
  if (node.kind !== 'box') return elementName(node);
  return node.name || (zoneMenu(page, node) || headerParts(page, node) ? 'Шапка' : isSection(page, id) ? 'Секція' : groupNames[node.look.layout ?? 'column']);
}
function wordsOf(page: Page, node: Node): string {
  if (node.kind === 'text') return plain(node.runs).replace(/\s+/g, ' ').trim();
  if (node.kind === 'button') return node.label.trim();
  if (node.kind === 'image') return node.alt.trim();
  if (node.kind !== 'box') return '';
  for (const id of node.children) {
    const child = page.nodes[id];
    const words = child && wordsOf(page, child);
    if (words) return words;
  }
  return '';
}

/** Телефон — це комп’ютер плюс розумні зміни плюс те, що людина змінила сама. */
export function lookOn(node: Node, device: 'desktop' | 'phone'): Look {
  if (device === 'desktop') return node.look;
  const look = { ...node.look, ...(node.look.layout === 'free' ? { layout: 'column' } : {}), ...(node.look.layout === 'grid' ? { cols: [1] } : {}), ...node.phone };
  for (const key of naturalOnPhone) if (look[key] === null) delete look[key];
  // Спільний відступ, змінений на телефоні, важливіший за окремі боки з комп’ютера.
  if (node.phone?.pad !== undefined) for (const key of padSides) if (node.phone[key] === undefined) delete look[key];
  return look as Look;
}

/** Ширина маленького фото чи значка в пікселях. Решта фото займають частку місця. */
export function smallWidth(node: Node | undefined, device: 'desktop' | 'phone'): number | undefined {
  if (node?.kind !== 'image') return undefined;
  const { size } = lookOn(node, device);
  if (typeof size === 'string' && Object.hasOwn(smallSizes, size)) return smallSizes[size as Small];
  return iconOf(node) ? smallSizes.m : undefined;
}

/** Як група лежить на цьому екрані. Сітка з одного стовпчика — це вже просто стовпчик. */
export function flowOf(box: BoxNode, device: 'desktop' | 'phone'): Layout {
  const look = lookOn(box, device);
  if (look.layout === 'columns' || look.layout === 'zones') return device === 'phone' ? 'column' : look.layout;
  if (look.layout === 'grid') return (look.cols?.length ?? 1) > 1 ? 'grid' : 'column';
  return look.layout ?? 'column';
}

/**
 * Посилання пишуть як зручно: телефон, пошта, сайт або «#секція».
 * Інших схем, як-от javascript:, не пропускаємо.
 */
export function href(page: Page, raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  if (value.startsWith('#')) return page.nodes[value.slice(1)] ? value : undefined;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(value)) return `mailto:${value}`;
  if (/^\+?[\d\s()-]{5,}$/.test(value)) return `tel:${value.replace(/[^\d+]/g, '')}`;
  if (/^[^\s/:?#]+\.[^\s/:?#.]{2,}(:\d+)?([/?#]\S*)?$/.test(value)) return `https://${value}`;
  return undefined;
}

export const hasZones = (look: Look) => look.layout === 'zones' || look.layout === 'columns';
export const lanesOf = (look: Look): readonly Zone[] =>
  look.layout === 'columns' && look.cols?.length !== 3 ? ['start', 'end'] : zones;

/** Незаповнену зону обираємо за порядком лише один раз, коли елемент додають. */
export function zoneOf(box: BoxNode, child: Node): Zone {
  const zone = child.look.zone;
  return zone && lanesOf(box.look).includes(zone) ? zone : 'start';
}

export function orderedChildren(page: Page, box: BoxNode) {
  return hasZones(box.look)
    ? lanesOf(box.look).flatMap(zone => box.children.filter(id => zoneOf(box, page.nodes[id]!) === zone))
    : box.children;
}

export function zoneMenu(page: Page, node: Node | undefined) {
  if (node?.kind !== 'box' || node.look.layout !== 'zones' || !isSection(page, node.id)) return;
  const inZone = (zone: Zone) => node.children.filter(id => zoneOf(node, page.nodes[id]!) === zone);
  const allButtons = (ids: string[]) => ids.length > 0 && ids.every(id => page.nodes[id]?.kind === 'button');
  if (node.look.menu === undefined && !allButtons(inZone('end'))) return;
  // Зона вирішує, де кнопка стоїть на комп’ютері. На телефоні в меню йдуть усі, інакше кнопка з центру висіла б під назвою.
  const items = orderedChildren(page, node).filter(id => zoneOf(node, page.nodes[id]!) === 'end' || page.nodes[id]?.kind === 'button');
  /** Зони, що цілком належать меню. У решті ховаються лише самі кнопки. */
  const lanes: Zone[] = allButtons(inZone('center')) ? ['center', 'end'] : ['end'];
  const enabled = node.look.menu !== false && lookOn(node, 'phone').layout === 'zones'
    && items.some(id => !lookOn(page.nodes[id]!, 'phone').hidden);
  return { items, lanes, enabled };
}

/** Ряд із кнопок існує тільки у верстці. Зміна напрямку не губить самих кнопок. */
export function inButtonRow(parent: BoxNode, node: Node) {
  return node.kind === 'button' && (parent.look.layout === 'columns' ? node.look.inline !== false
    : (parent.look.layout ?? 'column') === 'column' && node.look.inline);
}
