import { hasZones, lanesOf, zoneOf, type Zone, elements, flowOf as flowOn, kindName, ROOT, type BoxNode, type Page, type Tree } from '../core/model';
import { extract, isInside, isTop, type Place, type Side } from '../core/ops';
import { add, lockedAt, note, currentLook, get, moveTo, set } from './store';

/* Перетягування: з панелі, зі сторінки й ручкою. Місце шукаємо за справжніми розмірами елементів на сторінці. */

export interface Rect { left: number; top: number; right: number; bottom: number }
export const pageFrame = () => document.querySelector<HTMLIFrameElement>('.page-frame iframe');
const pageDoc = () => pageFrame()?.contentDocument;

type Load = { move: string } | { tree: Tree; section: boolean };

const within = (r: Rect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
const far = (r: Rect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

/** Екран показує групу так, як вона лежить зараз: на телефоні сітка стає одним стовпчиком. */
const flowOf = (box: BoxNode) => flowOn(box, get().device);

export function placeAt(page: Page, doc: Document, x: number, y: number, load: Load): Place | null {
  const moving = 'move' in load ? load.move : null;
  const onlySections = 'move' in load ? isTop(page, load.move) : load.section;
  const kids = (box: BoxNode) => box.children.flatMap(id => {
    const rect = id === moving ? undefined : doc.getElementById(id)?.getBoundingClientRect();
    return rect && rect.width + rect.height > 0 ? [{ id, rect }] : [];
  });
  const root = page.nodes[ROOT] as BoxNode;
  const nearest = (box: BoxNode, zone?: Zone) => kids(box).filter(kid => !zone || zoneOf(box, page.nodes[kid.id]!) === zone).reduce<{ id: string; rect: DOMRect } | null>((best, kid) => (!best || far(kid.rect, x, y) < far(best.rect, x, y) ? kid : best), null);
  const half = (rect: Rect, across: boolean): Side => (across ? (x < (rect.left + rect.right) / 2 ? 'left' : 'right') : y < (rect.top + rect.bottom) / 2 ? 'top' : 'bottom');

  if (onlySections) {
    const near = nearest(root);
    return near ? { beside: near.id, side: half(near.rect, false) } : { parent: ROOT, index: 0 };
  }

  let box = root;
  for (;;) {
    if (box.id !== ROOT && flowOf(box) === 'free') {
      const cells = cellAreas(box, doc);
      const closest = cells.sort((a, b) => far(a.rect, x, y) - far(b.rect, x, y))[0];
      if (closest) return { parent: box.id, index: moving && box.children.includes(moving) ? box.children.indexOf(moving) : box.children.length, cell: closest.cell };
    }
    const areas = zoneAreas(box, doc);
    const area = areas.find(area => within(area.rect, x, y));
    const zone = area?.zone;
    const near = nearest(box, zone);
    if (!near) return { parent: box.id, index: box.children.length, zone };
    const node = page.nodes[near.id]!;
    const { rect } = near;
    const flow = box.id === ROOT ? 'column' : flowOf(box);
    const inside = within(rect, x, y);
    // Смужка біля боку клітинки: тут міняють стовпчики місцями, а не заходять усередину.
    const rim = Math.min(28, rect.width / 8);
    const atRim = Math.min(Math.abs(x - rect.left), Math.abs(rect.right - x)) < rim;
    if (node.kind === 'box') {
      // Край групи — «поруч із групою», решта — «всередині». Над і під коротким стовпчиком сітки — теж усередині.
      const edge = Math.min(12, rect.width / 6, rect.height / 6);
      // Бічний край сітки — це її перший чи останній стовпчик, а не привід загорнути сітку в ще одну.
      const side = flowOf(node) === 'grid' ? 0 : flow === 'grid' ? rim : edge;
      const deep = inside && within({ left: rect.left + side, right: rect.right - side, top: rect.top + edge, bottom: rect.bottom - edge }, x, y);
      const under = flow === 'grid' && x >= rect.left + rim && x <= rect.right - rim && !inside;
      if (box.id === ROOT || deep || under) { box = node; continue; }
    }
    if (box.id === ROOT) return null;
    // Біля бічного краю — «стати поруч», і тоді з’являються стовпчики.
    const sideways = inside && Math.min(x - rect.left, rect.right - x) < Math.min(90, rect.width * .2);
    const upright = inside && Math.min(y - rect.top, rect.bottom - y) < rect.height * .25;
    const device = get().device;
    const aboveOrBelow = flow === 'grid' && !atRim && (upright || (x >= rect.left && x <= rect.right && !inside));
    const across = flow === 'column' ? sideways && device === 'desktop' : !aboveOrBelow;
    const kind = 'move' in load ? page.nodes[load.move]?.kind : load.tree.node.kind;
    const lane = box.look.layout === 'columns';
    const pair = kind === 'button' && node.kind === 'button';
    const horizontal = lane ? pair && !upright : box.look.layout === 'zones' ? true
      : pair && flow === 'column' && device === 'desktop' && !upright && y >= rect.top && y <= rect.bottom ? true : across;
    return { beside: near.id, side: half(rect, horizontal), device, zone };
  }
}

/** Порожні зони теж приймають елементи. Межі колонок враховують їхні частки. */
export function zoneAreas(box: BoxNode, doc: Document) {
  if (!hasZones(box.look) || get().device === 'phone') return [];
  const el = doc.getElementById(box.id);
  if (!el) return [];
  const { left, top, right, bottom } = el.getBoundingClientRect();
  const lanes = lanesOf(box.look);
  const style = doc.defaultView!.getComputedStyle(el);
  const start = left + parseFloat(style.paddingLeft);
  const width = right - parseFloat(style.paddingRight) - start;
  const cols = box.look.layout === 'columns' && box.look.cols?.length === lanes.length ? box.look.cols : lanes.map(() => 1);
  const share = width / cols.reduce((a, b) => a + b);
  let x = left;
  return lanes.map((zone, i) => {
    const edge = i === lanes.length - 1 ? right : start + share * cols.slice(0, i + 1).reduce((a, b) => a + b);
    const rect = { left: x, right: edge, top, bottom };
    x = edge;
    return { zone, rect };
  });
}

/** Риска, що показує, куди впаде. */
export function markFor(page: Page, doc: Document, place: Place): Rect | null {
  const rectOf = (id: string): Rect | undefined => {
    const rect = (id === ROOT ? doc.querySelector('.site') : doc.getElementById(id))?.getBoundingClientRect();
    return rect && { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  };
  const bar = (rect: Rect, side: Side): Rect => {
    if (side === 'top') return { ...rect, top: rect.top - 5, bottom: rect.top - 1 };
    if (side === 'bottom') return { ...rect, top: rect.bottom + 1, bottom: rect.bottom + 5 };
    if (side === 'left') return { ...rect, left: rect.left - 5, right: rect.left - 1 };
    return { ...rect, left: rect.right + 1, right: rect.right + 5 };
  };
  if ('beside' in place) {
    const rect = rectOf(place.beside);
    return rect ? bar(rect, place.side) : null;
  }
  const box = page.nodes[place.parent];
  if (box?.kind !== 'box') return null;
  if (place.cell) return cellAreas(box, doc).find(area => area.cell === place.cell)?.rect ?? null;
  if (place.zone) {
    const area = zoneAreas(box, doc).find(area => area.zone === place.zone);
    if (area) return area.rect;
  }
  const across = box.id !== ROOT && flowOf(box) !== 'column';
  const reverse = currentLook(box).reverse;
  const next = rectOf(box.children[place.index - (reverse ? 1 : 0)] ?? '');
  if (next) return bar(next, across ? 'left' : 'top');
  const before = rectOf(box.children[place.index - (reverse ? 0 : 1)] ?? '');
  if (before) return bar(before, across ? 'right' : 'bottom');
  return rectOf(box.id) ?? null;
}

/** Спільне для миші й пальця: зрушили на кілька пікселів — тягнемо, інакше це звичайне натискання. */
export function startDrag(event: PointerEvent, load: Load) {
  if (event.button !== 0) return;
  if ('move' in load && lockedAt(load.move)) { note('Спершу розблокуйте елемент.'); return; }
  if ('move' in load && event.altKey) load = { tree: extract(get().page, load.move), section: isTop(get().page, load.move) };
  const source = event.currentTarget as HTMLElement;
  const view = source.ownerDocument.defaultView!;
  const doc = pageDoc();
  const frame = pageFrame();
  if (!doc || !frame) return;
  const inPage = source.ownerDocument === doc;
  const from = { x: event.clientX, y: event.clientY };
  let moved = false;
  let point = from;
  let scroll = 0;
  /** Ярличок біля курсора: видно, що саме тягнуть, навіть коли сам елемент далеко. */
  const label = document.createElement('div');
  label.className = 'ghost';
  label.textContent = 'move' in load ? kindName(get().page, load.move) : load.section ? 'Секція' : elements[load.tree.node.kind].name;
  const showLabel = () => {
    const rect = frame.getBoundingClientRect();
    const scale = rect.width / frame.offsetWidth;
    const { x, y } = inPage ? { x: rect.left + point.x * scale, y: rect.top + point.y * scale } : point;
    label.style.translate = `${Math.round(x + 14)}px ${Math.round(y + 16)}px`;
  };

  const toPage = ({ x, y }: { x: number; y: number }) => {
    if (inPage) return { x, y };
    const rect = frame.getBoundingClientRect();
    const scale = rect.width / frame.offsetWidth;
    return { x: (x - rect.left) / scale, y: (y - rect.top) / scale };
  };
  function aim() {
    const { x, y } = toPage(point);
    const pane = doc!.defaultView!;
    if (x < 0 || y < 0 || x > pane.innerWidth || y > pane.innerHeight) { if (get().drop) set({ drop: null }); return; }
    const place = placeAt(get().page, doc!, x, y, load);
    const legal = place && !('move' in load && isInside(get().page, 'parent' in place ? place.parent : place.beside, load.move));
    const drop = legal ? place : null;
    if (JSON.stringify(drop) !== JSON.stringify(get().drop)) set({ drop });
  }
  function roll() {
    const { y } = toPage(point);
    const pane = doc!.defaultView!;
    const speed = y < 60 ? y - 60 : y > pane.innerHeight - 60 ? y - pane.innerHeight + 60 : 0;
    if (speed && y > -80 && y < pane.innerHeight + 80) { pane.scrollBy({ top: speed / 4, behavior: 'instant' }); aim(); }
    scroll = requestAnimationFrame(roll);
  }
  function onMove(next: PointerEvent) {
    point = { x: next.clientX, y: next.clientY };
    if (!moved) {
      if (Math.hypot(point.x - from.x, point.y - from.y) < 6) return;
      moved = true;
      source.setPointerCapture(next.pointerId);
      set({ dragging: true, extra: [], menu: false, target: null, hint: null, ...('move' in load ? { selected: load.move, lifted: load.move } : {}) });
      document.body.append(label);
      scroll = requestAnimationFrame(roll);
    }
    next.preventDefault();
    showLabel();
    aim();
  }
  function finish(drop: Place | null) {
    view.removeEventListener('pointermove', onMove);
    view.removeEventListener('pointerup', onUp);
    view.removeEventListener('pointercancel', onCancel);
    for (const place of [document, doc!]) place.removeEventListener('keydown', onEscape, true);
    cancelAnimationFrame(scroll);
    label.remove();
    if (!moved) return;
    // Браузер після відпускання ще надішле натискання — воно вже зайве.
    const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
    view.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => view.removeEventListener('click', swallow, true), 50);
    set({ dragging: false, lifted: null, drop: null });
    if (!drop) return;
    if ('move' in load) moveTo(load.move, drop); else add(load.tree, drop);
  }
  const onUp = () => finish(get().drop);
  const onCancel = () => finish(null);
  const onEscape = (key: KeyboardEvent) => { if (key.key === 'Escape' && moved) { key.stopPropagation(); finish(null); } };
  view.addEventListener('pointermove', onMove);
  view.addEventListener('pointerup', onUp);
  view.addEventListener('pointercancel', onCancel);
  for (const place of [document, doc]) place.addEventListener('keydown', onEscape, true);
}

export function cellAreas(box: BoxNode, doc: Document) {
  const el = doc.getElementById(box.id);
  if (!el || flowOf(box) !== 'free') return [];
  const bounds = el.getBoundingClientRect();
  const style = doc.defaultView!.getComputedStyle(el);
  const width = parseFloat(style.gridTemplateColumns);
  const height = parseFloat(style.gridTemplateRows);
  if (!Number.isFinite(width + height)) return [];
  return Array.from({ length: 9 }, (_, i) => {
    const left = bounds.left + parseFloat(style.paddingLeft) + (i % 3) * (width + parseFloat(style.columnGap));
    const top = bounds.top + parseFloat(style.paddingTop) + Math.floor(i / 3) * (height + parseFloat(style.rowGap));
    return { cell: i + 1, rect: { left, top, right: left + width, bottom: top + height } };
  });
}
