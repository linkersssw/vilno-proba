import { fonts } from './theme';
import { flowOf, hex, lookOn, naturalOnPhone, newId, ROOT, smallWidth, type FontKey, type Slide, type BoxNode, type Look, type Node, type Page, type Tree } from './model';

/* Дії над деревом. Кожна бере сторінку й повертає нову, стару не міняє: на цьому тримається «Скасувати». */

export type Side = 'top' | 'bottom' | 'left' | 'right';
/** Куди покласти: на номер у групі або впритул до елемента з якогось боку. */
export type Place = { parent: string; index: number } | { beside: string; side: Side; device?: 'phone' | 'desktop' };

const MAX_COLS = 6;
/** Більше чотирьох у ряд саме не росте: далі елементи переходять у новий ряд. */
const GROW_COLS = 4;

const parentMaps = new WeakMap<Page['nodes'], Map<string, string>>();
export function parentOf(page: Page, id: string): BoxNode | undefined {
  let map = parentMaps.get(page.nodes);
  if (!map) {
    map = new Map();
    for (const node of Object.values(page.nodes)) if (node.kind === 'box') for (const child of node.children) map.set(child, node.id);
    parentMaps.set(page.nodes, map);
  }
  const parent = map.get(id);
  return parent === undefined ? undefined : page.nodes[parent] as BoxNode;
}

/** Від секції до самого елемента, без кореня. */
export function pathTo(page: Page, id: string): string[] {
  const path: string[] = [];
  for (let at: string | undefined = id; at && at !== ROOT; at = parentOf(page, at)?.id) path.unshift(at);
  return path;
}
export const isTop = (page: Page, id: string) => parentOf(page, id)?.id === ROOT;
export const isInside = (page: Page, id: string, ancestor: string) => pathTo(page, id).includes(ancestor);
export const layoutOf = (box: BoxNode) => box.look.layout ?? 'column';

const put = (page: Page, ...nodes: Node[]): Page => ({ ...page, nodes: { ...page.nodes, ...Object.fromEntries(nodes.map(node => [node.id, node])) } });

export function patch(page: Page, id: string, change: object): Page {
  const node = page.nodes[id];
  return node ? put(page, { ...node, ...change } as Node) : page;
}

export function setPhotos(page: Page, id: string, [first, ...slides]: Slide[]): Page {
  if (page.nodes[id]?.kind !== 'image' || !first) return page;
  const { src, alt, focus } = first;
  return patch(page, id, { src, alt, focus, slides: slides.length ? slides : undefined });
}

/** На телефоні природний розмір може відрізнятися від заданого на комп’ютері. */
export function setLook(page: Page, id: string, device: 'desktop' | 'phone', change: Look): Page {
  const node = page.nodes[id];
  if (!node) return page;
  const next: Record<string, unknown> = { ...(device === 'phone' ? node.phone : node.look), ...change };
  if (device === 'phone') {
    for (const key of naturalOnPhone) {
      if (key in change && change[key] === undefined && node.look[key] !== undefined) next[key] = null;
    }
  }
  for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
  if (device === 'desktop') return patch(page, id, { look: next });
  return patch(page, id, { phone: Object.keys(next).length ? next : undefined });
}

/** «Як на комп’ютері» повертає успадкування лише для вибраних властивостей. */
export function resetPhone(page: Page, id: string, keys: readonly (keyof Look)[]): Page {
  const phone = page.nodes[id]?.phone;
  if (!phone || !keys.some(key => key in phone)) return page;
  const next = { ...phone };
  for (const key of keys) delete next[key];
  return patch(page, id, { phone: Object.keys(next).length ? next : undefined });
}

/** Частини дерева отримують нові номери, а посилання між ними йдуть слідом. */
export function plant(tree: Tree): { id: string; nodes: Record<string, Node> } {
  const nodes: Record<string, Node> = {};
  const keys = new Map<string, string>();
  const grow = (part: Tree): string => {
    const id = newId();
    if (part.key) keys.set(part.key, id);
    const children = part.children.map(grow);
    const copy = structuredClone(part.node);
    nodes[id] = (copy.kind === 'box' ? { ...copy, id, children } : { ...copy, id }) as Node;
    return id;
  };
  const id = grow(tree);
  const aim = (link: string) => (link.startsWith('#') && keys.has(link.slice(1)) ? `#${keys.get(link.slice(1))}` : link);
  for (const node of Object.values(nodes)) {
    if (node.kind === 'button' || node.kind === 'image') node.link = aim(node.link);
    if (node.kind === 'text') for (const run of node.runs) if (run.link) run.link = aim(run.link);
  }
  return { id, nodes };
}

export function extract(page: Page, id: string): Tree {
  const { id: key, ...node } = page.nodes[id]!;
  if (node.kind !== 'box') return { node, children: [], key };
  const { children, ...bare } = node;
  return { node: bare, children: children.map(child => extract(page, child)), key };
}

/* Стовпчиків стільки, скільки було елементів, — отже, вони йдуть парою: додали елемент, додався стовпчик. */
function withChild(box: BoxNode, index: number, id: string): BoxNode {
  const children = box.children.toSpliced(index, 0, id);
  const cols = box.look.cols;
  if (layoutOf(box) !== 'grid' || !cols || cols.length !== box.children.length || cols.length >= GROW_COLS) return { ...box, children };
  const average = Math.max(1, Math.round(cols.reduce((sum, col) => sum + col, 0) / cols.length));
  return { ...box, children, look: { ...box.look, cols: cols.toSpliced(index, 0, average) } };
}
function withoutChild(box: BoxNode, id: string): BoxNode {
  const index = box.children.indexOf(id);
  if (index < 0) return box;
  const children = box.children.toSpliced(index, 1);
  const cols = box.look.cols;
  if (layoutOf(box) !== 'grid' || !cols || cols.length !== box.children.length || cols.length < 2) return { ...box, children };
  return { ...box, children, look: { ...box.look, cols: cols.toSpliced(index, 1) } };
}
const swapChild = (box: BoxNode, from: string, to: string): BoxNode => ({ ...box, children: box.children.map(child => (child === from ? to : child)) });

/** Рахуємо за видимим порядком, навіть коли його перевернули лише на телефоні. */
export function besideChild(parent: BoxNode, id: string, device: 'desktop' | 'phone', after = true) {
  const forward = lookOn(parent, device).reverse ? !after : after;
  return { parent: parent.id, index: parent.children.indexOf(id) + (forward ? 1 : 0) };
}

/** Місце збоку перетворює на номер у групі. Якщо напрямок групи інший, загортає сусіда в нову. small — кладуть маленьке фото. */
function settle(page: Page, place: Place, small: boolean): { page: Page; parent: string; index: number } | null {
  if ('parent' in place) {
    const parent = page.nodes[place.parent];
    if (parent?.kind !== 'box') return null;
    return { page, parent: parent.id, index: Math.max(0, Math.min(place.index, parent.children.length)) };
  }
  const parent = parentOf(page, place.beside);
  if (!parent) return null;
  const across = place.side === 'left' || place.side === 'right';
  const after = place.side === 'bottom' || place.side === 'right';
  const device = place.device ?? 'desktop';
  const layout = device === 'phone' ? flowOf(parent, device) : layoutOf(parent);
  if (parent.id === ROOT || across === (layout !== 'column')) {
    return { page, ...besideChild(parent, place.beside, device, after) };
  }
  // Маленькому фото рівний стовпчик завеликий: воно стає в рядок із текстом і тримається поруч і на телефоні.
  const row = small || smallWidth(page.nodes[place.beside], device);
  const look: Look = !across ? { layout: 'column' } : row ? { layout: 'row', keep: true, valign: 'center' } : { layout: 'grid', cols: [1] };
  const wrap: BoxNode = { id: newId(), kind: 'box', look, children: [place.beside] };
  return { page: put(page, wrap, swapChild(parent, place.beside, wrap.id)), parent: wrap.id, index: after ? 1 : 0 };
}

export const sectionLook: Look = { layout: 'column', pad: 3 };

/** На верхньому рівні стоять лише секції, тому поодинокий елемент туди потрапляє у власній. */
function asSection(page: Page, id: string): { page: Page; id: string } {
  if (page.nodes[id]!.kind === 'box') return { page, id };
  const wrap: BoxNode = { id: newId(), kind: 'box', look: sectionLook, children: [id] };
  return { page: put(page, wrap), id: wrap.id };
}

export function insert(page: Page, place: Place, tree: Tree): { page: Page; id: string } | null {
  const spot = settle(page, place, !!smallWidth({ ...tree.node, id: '' } as Node, 'desktop'));
  if (!spot) return null;
  const part = plant(tree);
  let next: Page = { ...spot.page, nodes: { ...spot.page.nodes, ...part.nodes } };
  let top = part.id;
  if (spot.parent === ROOT) ({ page: next, id: top } = asSection(next, top));
  return { page: put(next, withChild(next.nodes[spot.parent] as BoxNode, spot.index, top)), id: part.id };
}

export function remove(page: Page, id: string): Page {
  const parent = parentOf(page, id);
  if (!parent) return page;
  const next = put(page, withoutChild(parent, id));
  const drop = (at: string) => {
    const node = next.nodes[at];
    delete next.nodes[at];
    if (node?.kind === 'box') node.children.forEach(drop);
  };
  drop(id);
  return next;
}

export function move(page: Page, id: string, place: Place): Page | null {
  const target = 'parent' in place ? place.parent : place.beside;
  const old = parentOf(page, id);
  if (!old || isInside(page, target, id)) return null;
  const spot = settle(page, place, !!smallWidth(page.nodes[id], 'desktop'));
  if (!spot) return null;
  let next = spot.page;
  const from = parentOf(next, id)!;
  const at = from.children.indexOf(id);
  if (from.id === spot.parent) {
    const to = at < spot.index ? spot.index - 1 : spot.index;
    if (to === at) return null;
    const children = from.children.toSpliced(at, 1).toSpliced(to, 0, id);
    // Ширина стовпчика їде разом зі своїм елементом.
    const cols = from.look.cols;
    const paired = layoutOf(from) === 'grid' && cols?.length === children.length;
    return put(next, { ...from, children, look: paired ? { ...from.look, cols: cols.toSpliced(at, 1).toSpliced(to, 0, cols[at]!) } : from.look });
  }
  next = put(next, withoutChild(from, id));
  let moved = id;
  if (spot.parent === ROOT) ({ page: next, id: moved } = asSection(next, id));
  next = put(next, withChild(next.nodes[spot.parent] as BoxNode, spot.index, moved));
  return tidy(next, from.id);
}

const structural = new Set(['layout', 'cols', 'gap', 'align', 'valign', 'reverse', 'keep']);
const isBare = (box: BoxNode) => !box.name && !box.photo && !box.phone && Object.keys(box.look).every(key => structural.has(key));

/** Після перенесення не лишаємо по собі порожніх і зайвих груп. Групу з власним виглядом не чіпаємо. */
function tidy(page: Page, id: string): Page {
  const node = page.nodes[id];
  const parent = node && parentOf(page, id);
  if (node?.kind !== 'box' || !parent || parent.id === ROOT || node.children.length > 1 || !isBare(node)) return page;
  const [only] = node.children;
  const next = put(page, only ? swapChild(parent, id, only) : withoutChild(parent, id));
  delete next.nodes[id];
  return only ? next : tidy(next, parent.id);
}

/** Помінятися місцями із сусідом. Далі краю своєї групи не йде: вихід назовні розвалював би розкладку одним натисканням. */
export function stepPlace(page: Page, id: string, step: -1 | 1): Place | null {
  const parent = parentOf(page, id);
  if (!parent) return null;
  const at = parent.children.indexOf(id);
  return parent.children[at + step] ? { parent: parent.id, index: step > 0 ? at + 2 : at - 1 } : null;
}

export function duplicate(page: Page, id: string, device: 'desktop' | 'phone' = 'desktop') {
  const parent = parentOf(page, id);
  return parent ? insert(page, besideChild(parent, id, device), extract(page, id)) : null;
}

export function wrap(page: Page, id: string): { page: Page; id: string } | null {
  const parent = parentOf(page, id);
  if (!parent || parent.id === ROOT) return null;
  const group: BoxNode = { id: newId(), kind: 'box', look: { layout: 'column' }, children: [id] };
  return { page: put(page, group, swapChild(parent, id, group.id)), id: group.id };
}

export function unwrap(page: Page, id: string): Page | null {
  const node = page.nodes[id];
  const parent = parentOf(page, id);
  if (node?.kind !== 'box' || !parent || parent.id === ROOT || !node.children.length) return null;
  const at = parent.children.indexOf(id);
  let box: BoxNode = withoutChild(parent, id);
  node.children.forEach((child, i) => { box = withChild(box, at + i, child); });
  const next = put(page, box);
  delete next.nodes[id];
  return next;
}

/** Рівні стовпчики. Кожен елемент сітки — окрема клітинка, тому вміст не губиться за будь-якої кількості. */
export const evenCols = (count: number) => Array.from({ length: Math.min(MAX_COLS, Math.max(1, count)) }, () => 1);

/** Межа між стовпчиками їде цілими частками, щоб рівне лишалося рівним. */
export function resizeCols(cols: number[], edge: number, share: number): number[] {
  const total = cols.reduce((sum, col) => sum + col, 0);
  const scale = Math.max(1, Math.ceil(12 / total));
  const next = cols.map(col => col * scale);
  const both = next[edge]! + next[edge + 1]!;
  const left = Math.min(both - 1, Math.max(1, next[edge]! + Math.round(share * total * scale)));
  next[edge] = left;
  next[edge + 1] = both - left;
  const divide = (a: number, b: number): number => (b ? divide(b, a % b) : a);
  const common = next.reduce(divide);
  return next.map(col => col / common);
}

const kinds = new Set(['box', 'text', 'image', 'button', 'line']);

const steps = [0, 1, 2, 3, 4];
const flags = [true, false];
const colors = ['fill', 'ink', 'edgeColor', 'underlineColor', 'menuFill', 'menuInk'] as const;
const allowed: { [K in Exclude<keyof Look, 'cols' | 'opacity' | typeof colors[number]>]-?: readonly Look[K][] } = {
  layout: ['column', 'row', 'grid'], gap: steps as Look['gap'][], pad: steps as Look['pad'][], padTop: steps as Look['pad'][], padBottom: steps as Look['pad'][], padSide: steps as Look['pad'][],
  above: steps as Look['pad'][], below: steps as Look['pad'][], align: ['start', 'center', 'end', 'between'], valign: ['start', 'center', 'end', 'stretch', 'baseline'],
  reverse: flags, keep: flags, tone: ['page', 'tint', 'accent', 'dark'], border: [true, false, 'thick'], stroke: ['ink', 'accent'], round: ['none', 's', 'm', 'l', 'full'], divider: flags, stick: flags,
  width: ['narrow', 'normal', 'wide', 'full'], height: ['half', 'screen'], size: [25, 50, 75, 'fit', 'full', 's', 'm', 'l', 'xl'], textSize: [0, 1, 2, 3, 4, 5, 6], color: ['muted', 'accent'],
  underline: flags, shadow: flags, menu: flags, font: Object.keys(fonts) as FontKey[],
  ratio: ['square', 'wide', 'landscape', 'portrait'], button: ['outline', 'link', 'soft'], plate: flags, hidden: flags,
};
/** Лишає лише знайомі властивості зі знайомими значеннями: решта або нічого не робить, або зламала б стилі. */
function clean<T extends object>(raw: T | undefined, phone = false): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if ((colors as readonly string[]).includes(key)) { if (hex(value)) out[key] = hex(value); }
    else if (key === 'opacity') { if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100) out.opacity = value; }
    else if (key === 'cols') { if (Array.isArray(value) && value.length && value.length <= MAX_COLS && value.every(col => Number.isFinite(col) && col > 0)) out.cols = value; }
    else if (phone && value === null) { if ((naturalOnPhone as readonly string[]).includes(key)) out[key] = null; }
    else if (Object.hasOwn(allowed, key) && (allowed[key as keyof typeof allowed] as readonly unknown[]).includes(value)) out[key] = value;
  }
  return out as T;
}

/** Збережене могло зіпсуватися або бути від новішої версії. Лишаємо те, що розуміємо, решту відкидаємо. */
export function repair(raw: unknown, fallback: Page): Page {
  const saved = raw as Partial<Page> | null;
  const root = saved?.nodes?.[ROOT];
  if (saved?.version !== 1 || root?.kind !== 'box') return fallback;
  const nodes: Page['nodes'] = {};
  const keep = (id: string): boolean => {
    const old = saved.nodes![id];
    if (!old || nodes[id] || !kinds.has(old.kind)) return false;
    const node: Node = { ...old, look: clean(old.look) };
    if (old.phone) node.phone = clean(old.phone, true);
    if (node.kind === 'image' && typeof node.src !== 'string') node.src = '';
    if (node.kind === 'text' && node.list && !['bullet', 'number', 'check'].includes(node.list)) delete node.list;
    nodes[id] = { ...node, id };
    if (node.kind === 'image' && node.slides !== undefined) {
      const slides = Array.isArray(node.slides) ? node.slides.filter(s => typeof s?.src === 'string' && s.src &&
        typeof s.alt === 'string' && Array.isArray(s.focus) && s.focus.length === 2 && s.focus.every(Number.isFinite)) : [];
      nodes[id] = {
        ...node, id, slides: slides.length ? slides : undefined,
        seconds: [0, 3, 5, 7].includes(node.seconds ?? 0) ? node.seconds : undefined,
        effect: ['fade', 'slide', 'zoom'].includes(node.effect ?? '') ? node.effect : undefined,
        indicator: ['dots', 'count', 'none'].includes(node.indicator ?? '') ? node.indicator : undefined,
        arrows: typeof node.arrows === 'boolean' ? node.arrows : undefined,
      };
    }
    if (node.kind === 'box') {
      const children = (Array.isArray(node.children) ? node.children : []).filter(keep);
      nodes[id] = { ...node, id, children };
    }
    if (node.kind === 'text' && !Array.isArray(node.runs)) nodes[id] = { ...node, id, runs: [] };
    return true;
  };
  keep(ROOT);
  return { version: 1, title: saved.title ?? '', theme: { ...fallback.theme, ...saved.theme }, nodes };
}

export function build(title: string, theme: Page['theme'], sections: Tree[]): Page {
  const all = plant({ node: { kind: 'box', look: {} }, children: sections });
  const { [all.id]: root, ...nodes } = all.nodes;
  return { version: 1, title, theme, nodes: { [ROOT]: { ...root!, id: ROOT } as BoxNode, ...nodes } };
}
