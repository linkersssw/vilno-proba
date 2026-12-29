import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { isGrid, smallCols } from '../core/css';
import { hasZones, zoneOf, elements, flowOf, kindName, ROOT, type BoxNode, type ElementKind, type Page } from '../core/model';
import { besideChild, parentOf, pathTo, resizeCols, type Place } from '../core/ops';
import { zoneAreas, markFor, startDrag, type Rect } from './drag';
import { Icon } from './Icon';
import { lockedAt, setLook, addKind, currentLook, get, patch, set, showPanel, useEditor } from './store';

interface Point { x: number; y: number }
interface Marks {
  extra: Rect[];
  zones: { id: string; zone: NonNullable<Place['zone']>; rect: Rect }[];
  gap?: { id: string; vertical: boolean; x: number; y: number };
   selected?: Rect; hover?: Rect; drop?: Rect; section?: Rect; end?: number; gutters: { grid: string; edge: number; x: number; rect: Rect }[]; empties: { id: string; rect: Rect }[]; plus?: Point; scroll: number; view: { width: number; height: number } }

/** Рамки, кнопки й риски поверх сторінки. Стоять за розмірами елементів і розкладки не зачіпають. */
export function Overlay({ doc, scale }: { doc: Document; scale: number }) {
  const state = useEditor();
  const { page, selected, hover, drop, dragging, lifted, hint, menu, target } = state;
  const view = doc.defaultView!;
  const [marks, setMarks] = useState<Marks | null>(null);
  const seen = useRef('');
  /** Поки пишуть, лишається сама рамка: кнопки поверх сусіднього тексту заважали б його бачити. Рух мишки повертає їх. */
  const [typing, setTyping] = useState(false);

  function measure() {
    const next = look(page, doc, state);
    const text = JSON.stringify(next);
    if (text === seen.current) return;
    seen.current = text;
    setMarks(next);
  }
  const latest = useRef(measure);
  latest.current = measure;
  useLayoutEffect(measure);
  useEffect(() => {
    const again = () => latest.current();
    const write = () => { setTyping(true); if (get().hint) set({ hint: null }); };
    const move = (event: globalThis.PointerEvent) => { if (event.movementX || event.movementY) setTyping(false); };
    const watch = new view.ResizeObserver(again);
    watch.observe(doc.body);
    doc.querySelectorAll('.menu-toggle').forEach(toggle => watch.observe(toggle.parentElement!));
    view.addEventListener('scroll', again, { passive: true, capture: true });
    view.addEventListener('resize', again);
    doc.addEventListener('load', again, true);
    doc.addEventListener('input', write);
    doc.addEventListener('pointermove', move);
    doc.fonts.ready.then(again);
    return () => {
      watch.disconnect();
      view.removeEventListener('scroll', again, true);
      view.removeEventListener('resize', again);
      doc.removeEventListener('load', again, true);
      doc.removeEventListener('input', write);
      doc.removeEventListener('pointermove', move);
    };
  }, [doc, view, page.nodes[ROOT]]);
  useEffect(() => setTyping(false), [selected]);
  // Меню «+» закривається, щойно взялися за щось інше: натиснули будь-де повз нього або почали писати.
  useEffect(() => {
    if (!menu) return;
    const close = () => set({ menu: false, target: null });
    const away = (event: Event) => { if (!(event.target as Element).closest('.menu, .plus')) close(); };
    window.addEventListener('pointerdown', away);
    doc.addEventListener('pointerdown', away);
    doc.addEventListener('input', close);
    return () => {
      window.removeEventListener('pointerdown', away);
      doc.removeEventListener('pointerdown', away);
      doc.removeEventListener('input', close);
    };
  }, [doc, menu]);
  useLayoutEffect(() => { doc.body.classList.toggle('is-dragging', dragging); }, [doc, dragging]);

  if (!marks) return null;
  const node = selected ? page.nodes[selected] : undefined;
  const parent = selected ? parentOf(page, selected) : undefined;
  const ui = 1 / scale;
  const at = (rect: Rect): CSSProperties => ({ left: rect.left, top: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top });
  // zoom збільшує й відступи, тому місце ділимо назад.
  const spot = (x: number, y: number): CSSProperties => ({ left: x * scale, top: y * scale, zoom: ui });
  // Виносимо виділення за межі кнопки й лінії, щоб бачити справжню рамку та її колір.
  const selection = (rect: Rect) => {
    if (!node || node.kind === 'text' || (node.kind === 'box' && !node.look.border)) return at(rect);
    return at({ left: Math.max(0, rect.left - 4), right: Math.min(marks.view.width, rect.right + 4), top: Math.max(0, rect.top - 4), bottom: rect.bottom + 4 });
  };
  const isOpen = (place: Place) => menu && JSON.stringify(target) === JSON.stringify(place);
  const topId = selected ? pathTo(page, selected)[0] : undefined;
  const sections = (page.nodes[ROOT] as BoxNode).children;
  const next: Place | null = node && parent && parent.id !== ROOT ? {
    ...besideChild(parent, node.id, state.device), zone: hasZones(parent.look) ? zoneOf(parent, node) : undefined,
  } : null;

  // Вибране стоїть там, де була б кнопка «Секція»: вона закрила б його ручку й напис. Виберуть саму секцію — кнопка повернеться.
  const middle = marks.view.width / 2;
  const crowded = !!marks.selected && !!marks.section && selected !== topId
    && marks.selected.bottom + (TAG + 18) * ui > marks.section.bottom && marks.selected.left < middle + 70 * ui && marks.selected.right > middle - 70 * ui;

  // Навели на «+» — жовта риска показує, куди саме воно додасть.
  const show = (place: Place) => ({ onPointerEnter: () => set({ hint: place }), onPointerLeave: () => set({ hint: null }) });
  const plus = (key: string, { x, y }: Point, place: Place, label: string) => (
    <button type="button" key={key} className="plus" style={spot(x, y)} aria-label={label} title={label} aria-expanded={isOpen(place)} {...show(place)}
      onClick={() => (isOpen(place) ? set({ menu: false, target: null }) : set({ target: place, menu: true }))}><Icon name="plus" size={16} /></button>
  );
  const sectionPlus = (y: number, place: Place, label: ReactNode) => (
    <button type="button" className="plus" data-wide="" style={spot(marks.view.width / 2, y)} {...show(place)} onClick={() => showPanel('add', place)}><Icon name="plus" size={18} />{label}</button>
  );
  const line = dragging ? drop : target ?? hint;
  // Секція на весь екран закінчується рівно з екраном, і пів кнопки сховалося б за краєм.
  const floor = marks.scroll + marks.view.height;
  const inSight = (y: number) => (y > floor - 20 && y < floor + 20 ? floor - 20 : y);

  return (
    <div className="over" onMouseDown={event => event.preventDefault()}>
      {lifted && <style>{`#${lifted}{opacity:.35}`}</style>}
      {marks.hover && !dragging && hover !== selected && (
        // Текст, фото й кнопку видно й так. Назва потрібна групі: інакше не зрозуміло, що саме вибереться.
        <div className="outline" data-soft="" style={at(marks.hover)}>{page.nodes[hover!]?.kind === 'box' && <span style={{ zoom: ui }}>{kindName(page, hover!)}</span>}</div>
      )}
      {marks.extra.map((rect, i) => <div key={i} className="outline" style={at(rect)} />)}
      {marks.selected && (!dragging || lifted) && <div className="outline" style={selection(marks.selected)} />}
      {marks.drop && line && !menu && <div className="dropbar" data-area={'parent' in line && marks.drop.bottom - marks.drop.top > 8 && marks.drop.right - marks.drop.left > 8 ? '' : undefined} style={at(marks.drop)} />}
      {!dragging && !sections.length && (
        <div className="blank" style={{ ...spot(0, marks.view.height * .3), width: marks.view.width * scale }}>
          <p>Сторінка порожня.<br />Почніть із готової секції або з одного елемента.</p>
          <button type="button" className="plus" data-wide="" onClick={() => showPanel('add')}><Icon name="plus" size={18} />Додати</button>
        </div>
      )}
      {dragging && marks.zones.map(({ zone, rect }) => <div key={zone} className="zone-hint" style={at(rect)} data-active={drop?.zone === zone}>
        <span style={{ zoom: ui }}>{zoneNames[zone]}</span></div>)}
      {!dragging && !typing && !state.extra.length && !(selected && lockedAt(selected)) && <>
        {marks.zones.map(({ id, zone, rect }) => plus(zone, { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 },
          { parent: id, zone, index: (page.nodes[id] as BoxNode).children.length }, 'Додати ' + zoneNames[zone].toLowerCase()))}
        {!TOUCH && marks.selected && node && parent && parent.id !== ROOT && node.kind !== 'line' &&
          <Handle id={node.id} style={spot(Math.min(marks.selected.right + (node.kind === 'button' ? 11 : 0), marks.view.width - 7), (marks.selected.top + marks.selected.bottom) / 2)} />}
        {!TOUCH && marks.gap && <Handle id={marks.gap.id} style={spot(marks.gap.x, marks.gap.y)} gap vertical={marks.gap.vertical} />}
        {marks.gutters.map(gutter => <Gutter key={gutter.grid + gutter.edge} {...gutter} doc={doc} />)}
        {marks.empties.map(({ id, rect }) => plus(id, { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 }, { parent: id, index: 0 }, 'Додати сюди'))}
        {!TOUCH && next && marks.plus && plus('next', marks.plus, next, 'Додати поруч')}
        {marks.section && topId && topId !== sections.at(-1) && !crowded && sectionPlus(inSight(marks.section.bottom), { beside: topId, side: 'bottom' }, 'Секція')}
        {marks.end !== undefined && sectionPlus(marks.end, { parent: ROOT, index: sections.length }, 'Додати секцію')}
        {!TOUCH && node && marks.selected && <Tag id={node.id} name={kindName(page, node.id)} lane={!!parent && hasZones(parent.look)} rect={marks.selected} scroll={marks.scroll} scale={scale} />}
        {menu && target && marks.drop && <Menu place={target} rect={marks.drop} marks={marks} scale={scale} />}
      </>}
    </div>
  );
}

const TOUCH = matchMedia('(pointer: coarse)').matches;
const TAG = 24;
/**
 * Ручка: за неї тягнуть. Стоїть збоку від рамки, бо зверху закривала б текст над вибраним.
 * Секції збоку місця немає, тому в неї ярличок із назвою зверху. Верх сховався — ручка лишається біля краю екрана.
 */
function Tag({ id, name, rect, scroll, scale, lane }: { id: string; name: string; rect: Rect; scroll: number; scale: number; lane: boolean }) {
  const width = Math.min(TAG, rect.left * scale);
  const side = width >= 16 && !lane;
  const height = TAG / scale;
  const above = rect.top - height;
  // Над першою секцією місця немає, а всередині шапки, навіть із відкритим меню, ярличок закрив би логотип.
  const low = !side && !lane && above < scroll && rect.top >= scroll && rect.bottom - rect.top < 400;
  const top = low ? rect.bottom : lane ? (above >= scroll ? above : rect.bottom) : !side && above >= scroll ? above : Math.min(Math.max(rect.top, scroll), Math.max(rect.top, rect.bottom - height));
  return (
    <button type="button" className="tag" data-side={side || lane || undefined} tabIndex={-1} aria-label={`Перенести: ${name}`} title="Потягніть, щоб перенести"
      style={{ left: lane ? (rect.left + rect.right) * scale / 2 - TAG / 2 : rect.left * scale - (side ? width : 0), top: top * scale, width: lane ? TAG : side ? width : undefined, zoom: 1 / scale }}
      onPointerDown={event => startDrag(event.nativeEvent, { move: id })}><Icon name="grip" size={14} />{!side && !lane && name}</button>
  );
}

function look(page: Page, doc: Document, state: ReturnType<typeof get>): Marks {
  const view = doc.defaultView!;
  const shift = (rect: Rect): Rect => ({ left: Math.round(rect.left + view.scrollX), right: Math.round(rect.right + view.scrollX), top: Math.round(rect.top + view.scrollY), bottom: Math.round(rect.bottom + view.scrollY) });
  const rectOf = (id: string | null | undefined) => {
    const rect = id ? doc.getElementById(id)?.getBoundingClientRect() : undefined;
    return rect && rect.width + rect.height > 0 ? shift(rect) : undefined;
  };
  const { selected, device } = state;
  const node = selected ? page.nodes[selected] : undefined;
  const parent = selected ? parentOf(page, selected) : undefined;
  const place = state.drop ?? state.target ?? state.hint;
  const drop = place && markFor(page, doc, place);
  const last = rectOf((page.nodes[ROOT] as BoxNode).children.at(-1));
  const marks: Marks = {
    selected: rectOf(selected), hover: rectOf(state.hover), drop: drop ? shift(drop) : undefined,
    section: selected ? rectOf(pathTo(page, selected)[0]) : undefined, end: last && last.bottom + 45,
    zones: [], extra: state.extra.flatMap(id => rectOf(id) ?? []),
    gutters: [], empties: [], scroll: Math.round(view.scrollY), view: { width: view.innerWidth, height: view.innerHeight },
  };
  for (const item of Object.values(page.nodes)) {
    if (item.kind !== 'box' || item.id === ROOT) continue;
    const goal = state.drop && ('parent' in state.drop ? state.drop.parent : parentOf(page, state.drop.beside)?.id);
    if ((state.dragging ? goal : selected) === item.id && hasZones(item.look) && device === 'desktop') {
      for (const { zone, rect } of zoneAreas(item, doc)) {
        if (state.dragging || !item.children.some(id => zoneOf(item, page.nodes[id]!) === zone)) marks.zones.push({ id: item.id, rect: shift(rect), zone });
      }
      continue;
    }
    if (item.children.length) continue;
    const rect = rectOf(item.id);
    if (rect) marks.empties.push({ id: item.id, rect });
  }
  if (marks.selected && parent && parent.id !== ROOT) {
    const rect = marks.selected;
    const beside = rectOf(parent.children[parent.children.indexOf(selected!) + (currentLook(parent).reverse ? -1 : 1)]);
    // Посередині проміжку до сусіда, щоб не лягати ні на той текст, ні на цей.
    const middle = (from: number, to: number | undefined) => (to !== undefined && to >= from ? from + Math.min(14, (to - from) / 2) : from + 14);
    // Ближче до середини групи: під вузькою кнопкою «+» ліг би на початок тексту нижче.
    const own = (rect.left + rect.right) / 2;
    const around = rectOf(parent.id);
    const aside = around ? (around.left + around.right) / 2 - own : 0;
    const lane = doc.getElementById(selected!)?.closest<HTMLElement>('.lane')?.dataset.zone;
    const vertical = flowOf(parent, device) === 'column' || parent.look.layout === 'columns';
    if (beside && !hasZones(parent.look) && (vertical ? beside.top > rect.bottom + 5 : beside.left > rect.right + 5)) {
      marks.gap = { id: parent.id, vertical, x: vertical ? rect.left + 14 : (rect.right + beside.left) / 2, y: vertical ? (rect.bottom + beside.top) / 2 : rect.top + 8 };
    }
    if (!lane) marks.plus = vertical
      ? { x: own + Math.max(-160, Math.min(160, aside)), y: middle(rect.bottom, beside?.top) }
      // Збоку від значка «+» закрив би і його, і текст поруч, тому стає під ним.
      : rect.right - rect.left < 60 ? { x: own, y: rect.bottom + 16 }
      : { x: Math.min(middle(rect.right, beside?.left), view.innerWidth - 16), y: rect.bottom + 16 };
  }
  // Ширину стовпчиків тягнуть із будь-якого місця всередині сітки, а не лише коли вибрано саму сітку.
  const grid = [node, ...pathTo(page, selected ?? ROOT).toReversed().map(id => page.nodes[id])].find(isGrid);
  if (grid && device === 'desktop' && !state.tablet) marks.gutters = gutters(page, grid, doc, shift);
  return marks;
}

function gutters(page: Page, grid: BoxNode, doc: Document, shift: (rect: Rect) => Rect) {
  const el = doc.getElementById(grid.id);
  if (!el) return [];
  const style = doc.defaultView!.getComputedStyle(el);
  const tracks = style.gridTemplateColumns.split(' ').map(parseFloat);
  if (tracks.some(Number.isNaN)) return [];
  const gap = parseFloat(style.columnGap) || 0;
  const box = el.getBoundingClientRect();
  // Стовпчик маленького фото сам завширшки з фото: тягнути його межу нема куди.
  const narrow = smallCols(page, grid, 'desktop');
  let x = box.left + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.borderLeftWidth) || 0);
  return tracks.slice(0, -1).flatMap((track, edge) => {
    x += track + gap;
    if (narrow[edge] || narrow[edge + 1]) return [];
    const rect = shift({ left: x - gap / 2, right: x - gap / 2, top: box.top, bottom: box.bottom });
    return [{ grid: grid.id, edge, x: rect.left, rect }];
  });
}

/** Межа між стовпчиками: потягнули — один ширшає, сусідній вужчає. */
function Gutter({ grid, edge, x, rect, doc }: Marks['gutters'][number] & { doc: Document }) {
  const [on, setOn] = useState(false);
  const start = useRef({ x: 0, cols: [] as number[], width: 1 });
  function down(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const node = get().page.nodes[grid] as BoxNode;
    start.current = { x: event.clientX, cols: node.look.cols ?? [1], width: doc.getElementById(grid)!.clientWidth };
    setOn(true);
  }
  function drag(event: PointerEvent) {
    if (!on) return;
    const { cols, width } = start.current;
    const next = resizeCols(cols, edge, (event.clientX - start.current.x) / width);
    const node = get().page.nodes[grid] as BoxNode;
    if (String(next) !== String(node.look.cols)) patch(grid, { look: { ...node.look, cols: next } }, `cols-${start.current.x}`);
  }
  return <div className="gutter" data-on={on || undefined} title="Потягніть, щоб змінити ширину" style={{ left: x, top: rect.top, height: rect.bottom - rect.top }}
    onPointerDown={down} onPointerMove={drag} onPointerUp={() => setOn(false)} onPointerCancel={() => setOn(false)} />;
}

function Menu({ place, rect, marks, scale }: { place: Place; rect: Rect; marks: Marks; scale: number }) {
  const ui = 1 / scale;
  const [width, height] = [210 * ui, Math.min(marks.view.height - 12, (Object.keys(elements).length * 44 + 12) * ui)];
  const below = (rect.top + rect.bottom) / 2 + 22 * ui;
  const top = below + height > marks.scroll + marks.view.height ? Math.max(marks.scroll + 6, (rect.top + rect.bottom) / 2 - height - 22 * ui) : below;
  const left = Math.max(6, Math.min((rect.left + rect.right) / 2 - width / 2, marks.view.width - width - 6));
  return (
    <div className="menu" role="menu" aria-label="Що додати" style={{ left: left * scale, top: top * scale, maxHeight: height * scale, zoom: ui }}>
      {(Object.keys(elements) as ElementKind[]).map(kind => <button type="button" role="menuitem" key={kind} onClick={() => addKind(kind, place)}><Icon name={kind} size={20} />{elements[kind].name}</button>)}
    </div>
  );
}

const zoneNames = { start: 'Ліворуч', center: 'По центру', end: 'Праворуч' };
function Handle({ id, style, gap, vertical }: { id: string; style: CSSProperties; gap?: boolean; vertical?: boolean }) {
  const start = useRef({ at: 0, index: 0, tag: '' });
  const node = get().page.nodes[id]!;
  const look = currentLook(node);
  const sizes = (typeof look.size === 'string' && ['s', 'm', 'l', 'xl'].includes(look.size) ||
    node.kind === 'image' && node.src.startsWith('icon:')) ? ['s', 'm', 'l', 'xl'] as const : [25, 50, 75, 'full'] as const;
  const index = gap ? look.gap ?? 2 : sizes.findIndex(size => size === look.size);
  const current = index >= 0 ? index : node.kind === 'button' ? 0 : sizes[0] === 's' ? 1 : sizes.length - 1;
  const shift = (step: number, tag?: string) => {
    const at = Math.max(0, Math.min(step, gap ? 4 : sizes.length - 1));
    if (at === current) return;
    setLook(id, gap ? { gap: at as 0 | 1 | 2 | 3 | 4 } : { fixed: undefined, size: sizes[at] }, tag);
  };
  const title = gap ? 'Змінити проміжок' : 'Змінити ширину';
  return <button type="button" className="handle" data-gap={gap} data-y={vertical} style={style} title={title} aria-label={title}
    onPointerDown={event => {
      event.preventDefault();
      start.current = { at: vertical ? event.clientY : event.clientX, index: current, tag: 'drag-' + event.timeStamp };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const delta = (vertical ? event.clientY : event.clientX) - start.current.at;
      shift(start.current.index + Math.round(delta / (gap ? 18 : 55)), start.current.tag);
    }}
    onKeyDown={event => {
      if (!event.key.startsWith('Arrow')) return;
      event.stopPropagation(); event.preventDefault();
      shift(current + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1));
    }} />;
}
