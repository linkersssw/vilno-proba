// Полотно: сторінка, вибір, перетягування й розміри.

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { addBlock, find, insert, move, parentOf, pathTo, phoneOrder, setContent, setPlace, setWidth } from '../core/actions.ts';
import { fitted, type Part } from '../core/blocks.ts';
import { twinsOf } from '../core/list.ts';
import { OVER_STEP, type PhotoBook } from '../core/looks.ts';
import { flowOf, isOver, nudge, seen, type Device, type Page, type Side, type Target, type Width } from '../core/model.ts';
import { Site, type Editing } from '../core/Site.tsx';
import { contentRect, elementOf, findDrop, type Drop, type Rect } from './drop.ts';
import { titleOf, type Commit } from './state.ts';
import { Icon } from './ui.tsx';

export type View = Device | 'both';
const BOARD_NAME: Record<Device, string> = { desktop: 'Комп’ютер', phone: 'Телефон' };
const BOARD_GAP = 36;

const WIDTHS: [Width, number][] = [['1/4', 0.25], ['1/3', 1 / 3], ['1/2', 0.5], ['2/3', 2 / 3], ['3/4', 0.75], ['full', 1]];
const nearest = <T,>(list: [T, number][], value: number) => list.reduce((best, one) => (Math.abs(one[1] - value) < Math.abs(best[1] - value) ? one : best));

/** Елемент або готовий блок, який тягнуть із панелі «Додати». */
export interface PanelDrag {
  part: Part;
  block: boolean;
  x: number;
  y: number;
}

interface Props {
  page: Page;
  photos: PhotoBook;
  view: View;
  device: Device;
  target: Target;
  /** Редактор на екрані телефона: сторінка на всю ширину, без полів і масштабу. */
  narrow: boolean;
  selected: string | null;
  textId: string | null;
  panelDrag: PanelDrag | null;
  onPanelDragEnd: () => void;
  onDevice: (device: Device) => void;
  onSelect: (id: string | null) => void;
  /** Ще одне натискання на вибране: змінити слова чи фото. */
  onOpen: (id: string) => void;
  onTextEnd: () => void;
  onAdd: (what: 'parts' | 'blocks') => void;
  onCommit: Commit;
  /** Яким елементам на якому пристрої закрито текст. */
  onCovered: (covered: Record<string, string>) => void;
}

interface Drag {
  id: string | null;
  device: Device;
  x: number;
  y: number;
  touch: boolean;
  drop: Drop | null;
}

interface Marks {
  selected: Rect | null;
  parent: Rect | null;
  hover: Rect | null;
  /** Блок, у якому зараз людина: під ним стоїть «＋». */
  block: Rect | null;
  /** Те саме в решті однакових карток. */
  twins: Rect[];
  covered: { id: string; rect: Rect }[];
}

const NO_MARKS: Marks = { selected: null, parent: null, hover: null, block: null, twins: [], covered: [] };

const Paper = memo(function Paper({ page, photos, device, editing }: { page: Page; photos: PhotoBook; device: Device; editing: Editing }) {
  return <Site page={page} photos={photos} device={device} editing={editing} />;
});

export function Canvas(props: Props) {
  const { page, photos, view, device, target, narrow, selected, textId, panelDrag, onPanelDragEnd, onDevice, onSelect, onOpen, onTextEnd, onAdd, onCommit, onCovered } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(900);
  const [heights, setHeights] = useState<Record<Device, number>>({ desktop: 0, phone: 0 });
  const [draft, setDraft] = useState<Page | null>(null);
  const [hover, setHover] = useState<{ id: string; device: Device } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [badge, setBadge] = useState<{ x: number; y: number; text: string } | null>(null);
  const [guide, setGuide] = useState<{ rects: Rect[]; active: number } | null>(null);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);

  const shown = draft ?? page;
  const devices: Device[] = view === 'both' ? ['desktop', 'phone'] : [view];
  // На справжньому телефоні сторінка така завширшки, як його екран: видно рівно те, що побачать люди.
  const paperWidth: Record<Device, number> = { desktop: 1200, phone: narrow ? Math.max(320, Math.min(430, room)) : 390 };
  const total = devices.reduce((sum, one) => sum + paperWidth[one], 0);
  const scale = Math.min(1, (room - (devices.length - 1) * BOARD_GAP) / total);

  // Обробники живуть довше за один показ, тому беруть свіже звідси.
  const now = useRef({ page, shown, device, target, selected, scale });
  now.current = { page, shown, device, target, selected, scale };
  /** Палець підняв елемент: доки він тягне, сторінка під ним не гортається. */
  const lifted = useRef(false);

  const boardOf = useCallback((one: Device) => stage.current?.querySelector<HTMLElement>(`[data-board="${one}"]`) ?? null, []);

  const toStage = useCallback((rect: Rect): Rect => {
    const origin = stage.current!.getBoundingClientRect();
    return { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height };
  }, []);

  /** Показує вибране, якщо його закрили панель чи клавіатура або його вибрали не на полотні. */
  const reveal = useCallback(
    (whole: boolean) => {
      const { device: active, selected: id } = now.current;
      const board = boardOf(active);
      const element = board && id ? elementOf(board, id) : null;
      if (!element) return;
      const box = scroller.current!.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      // Угорі лишаємо місце для напису над рамкою.
      const top = box.top + 40;
      const bottom = box.bottom - 24;
      const lost = whole ? rect.top < top || rect.bottom > bottom : rect.bottom < top || rect.top > bottom;
      if (!lost) return;
      const fits = rect.height < bottom - top;
      scroller.current!.scrollTop += fits && rect.top > top ? rect.bottom - bottom : rect.top - top;
    },
    [boardOf],
  );

  useLayoutEffect(() => {
    const node = scroller.current!;
    let height = node.clientHeight;
    const update = () => {
      const css = getComputedStyle(node);
      setRoom(node.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
      if (node.clientHeight < height) reveal(true);
      height = node.clientHeight;
    };
    update();
    const watch = new ResizeObserver(update);
    watch.observe(node);
    return () => watch.disconnect();
  }, [reveal]);

  // Safari на iPhone зважає на заборону гортання, лише коли слухача додано заздалегідь і не пасивно.
  useEffect(() => {
    const node = scroller.current!;
    const hold = (event: TouchEvent) => {
      if (lifted.current && event.cancelable) event.preventDefault();
    };
    node.addEventListener('touchmove', hold, { passive: false });
    return () => node.removeEventListener('touchmove', hold);
  }, []);

  const measure = useCallback(() => {
    if (!stage.current) return;
    const { shown: current, device: active, selected: id } = now.current;
    const board = boardOf(active);
    const rect = (where: HTMLElement | null, which: string | null | undefined) => {
      const element = where && which ? elementOf(where, which) : null;
      return element ? toStage(element.getBoundingClientRect()) : null;
    };
    const covered: Marks['covered'] = [];
    const report: Record<string, string> = {};
    for (const one of ['desktop', 'phone'] as const) {
      const paper = boardOf(one);
      if (!paper) continue;
      for (const over of paper.querySelectorAll<HTMLElement>('[data-over]')) {
        const text = coveredText(over, paper);
        if (!text) continue;
        report[over.dataset.id!] = `${BOARD_NAME[one].toLowerCase()}: «${text}»`;
        covered.push({ id: over.dataset.id!, rect: toStage(over.getBoundingClientRect()) });
      }
    }
    const path = pathTo(current.items, id);
    const next: Marks = {
      selected: rect(board, id),
      parent: rect(board, path.at(-2)?.id),
      hover: hover ? rect(boardOf(hover.device), hover.id) : null,
      block: rect(board, path[0]?.id),
      twins: id ? twinsOf(current, id).flatMap((twin) => rect(board, twin) ?? []) : [],
      covered,
    };
    setMarks((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    onCovered(report);
  }, [boardOf, toStage, hover, onCovered]);

  useLayoutEffect(measure, [measure, shown, photos, device, selected, scale, view, heights, textId]);

  useEffect(() => {
    const watch = new ResizeObserver(() => {
      const next = { desktop: boardOf('desktop')?.offsetHeight ?? 0, phone: boardOf('phone')?.offsetHeight ?? 0 };
      setHeights((old) => (old.desktop === next.desktop && old.phone === next.phone ? old : next));
      measure();
    });
    stage.current!.querySelectorAll('[data-board]').forEach((node) => watch.observe(node));
    return () => watch.disconnect();
  }, [view, boardOf, measure]);

  // Поле, у якому писали на сторінці, зникло. Без цього клавіатура втратила б своє місце.
  const wrote = useRef(false);
  useEffect(() => {
    if (wrote.current && !textId && document.activeElement === document.body) scroller.current?.focus({ preventScroll: true });
    wrote.current = textId !== null;
  }, [textId]);

  // Вибране зі структури чи клавіатурою має бути видно. Щойно додане показуємо цілим, а те, чого торкнулися, не зсуваємо.
  const before = useRef(page);
  useEffect(() => reveal(selected !== null && !find(before.current, selected)), [selected, device, view, reveal]);
  useEffect(() => {
    before.current = page;
  }, [page]);
  // Людина пише в панелі, а текст на сторінці росте й може сховатися під нею.
  useEffect(() => {
    if (document.activeElement?.matches('[data-words]')) reveal(true);
  }, [page, reveal]);

  const onText = useCallback(
    (id: string, text: string) => {
      onTextEnd();
      if (find(now.current.page, id)?.content.text !== text) onCommit(setContent(now.current.page, id, { text }));
    },
    [onCommit, onTextEnd],
  );

  /** Що лежить під курсором і на якому пристрої. */
  const under = (target: EventTarget | null): { id: string; device: Device } | null => {
    const element = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-id]');
    const board = element?.closest<HTMLElement>('[data-board]');
    return element && board ? { id: element.dataset.id!, device: board.dataset.board as Device } : null;
  };

  // ——— Перетягування ———

  const trackDrag = useCallback(
    (start: { id: string | null; part?: Part; block?: boolean; device: Device; x: number; y: number; touch?: boolean; onEnd?: () => void }) => {
      const point = { x: start.x, y: start.y };
      const touch = start.touch ?? false;
      const box = start.id ? find(now.current.page, start.id)?.kind === 'box' : start.part!.build().kind === 'box';
      const ghost = makeGhost(start.id ? elementOf(boardOf(start.device)!, start.id) : null, now.current.scale);
      let drop: Drop | null = null;
      let frame = 0;
      let moved = false;
      let one = start.device;

      const update = () => {
        // Новий елемент ще нічий: його кидають на той екран, над яким він зараз.
        const below = start.id ? null : document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>('[data-board]');
        if (below) one = below.dataset.board as Device;
        const board = boardOf(one);
        if (!board) return;
        drop = findDrop({ board, page: now.current.page, device: one, target: now.current.target, id: start.id, block: start.block ?? false, box, ...point });
        // Під пальцем копії не видно, тому вона стоїть над ним.
        if (ghost) ghost.node.style.transform = touch ? `translate(${point.x - ghost.width / 2}px, ${point.y - ghost.height - 34}px)` : `translate(${point.x + 14}px, ${point.y + 14}px)`;
        setDrag({ id: start.id, device: one, touch, ...point, drop });
      };
      // Біля краю полотно гортається саме, інакше до сусіднього блока не дотягнутися.
      // Щойно підняте біля краю ще нікуди не несуть, тому чекаємо на рух.
      const roll = () => {
        const area = scroller.current!.getBoundingClientRect();
        const edge = Math.min(70, area.height * 0.18);
        const up = area.top + edge - point.y;
        const down = point.y - (area.bottom - edge);
        const speed = up > 0 ? -up : down > 0 ? down : 0;
        if (moved && speed && point.x > area.left && point.x < area.right) {
          scroller.current!.scrollTop += Math.max(-16, Math.min(16, speed / 4));
          update();
        }
        frame = requestAnimationFrame(roll);
      };
      const onMove = (event: PointerEvent) => {
        point.x = event.clientX;
        point.y = event.clientY;
        moved ||= Math.hypot(point.x - start.x, point.y - start.y) > 14;
        update();
      };
      const finish = (event: Event) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('keydown', onKey, true);
        cancelAnimationFrame(frame);
        ghost?.node.remove();
        lifted.current = false;
        setDrag(null);
        start.onEnd?.();
        if (event.type !== 'pointerup' || !drop?.spot) return;
        const { page: current, target: goal } = now.current;
        const spot = drop.spot;
        if (spot.type === 'order') onCommit(phoneOrder(current, spot.parentId, start.id!, spot.beforeId), { select: start.id });
        else if (start.id) onCommit(move(current, start.id, spot, one), { select: start.id });
        else {
          onDevice(one);
          const item = start.block ? start.part!.build() : fitted(current, start.part!, spot, one === 'phone' ? goal : 'desktop');
          // Шапку й підвал кинули будь-куди, а стоять вони на своїх місцях.
          onCommit(start.block && item.role !== 'plain' ? addBlock(current, item, null) : insert(current, item, spot, one), { select: item.id });
        }
      };
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        finish(event);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('keydown', onKey, true);
      frame = requestAnimationFrame(roll);
      update();
    },
    [boardOf, onCommit, onDevice],
  );

  useEffect(() => {
    if (panelDrag) trackDrag({ id: null, ...panelDrag, device: now.current.device, onEnd: onPanelDragEnd });
  }, [panelDrag, trackDrag, onPanelDragEnd]);

  /** Закріплений елемент рухається вільно, але кроками, і сам чіпляється до найближчого краю. */
  const trackOver = (id: string, one: Device, startX: number, startY: number) => {
    const board = boardOf(one)!;
    const element = elementOf(board, id)!;
    const host = elementOf(board, parentOf(now.current.page, id)!.id)!;
    const from = element.getBoundingClientRect();
    const zoom = now.current.scale;
    const size = { width: element.offsetWidth * zoom, height: element.offsetHeight * zoom };
    let next: Page | null = null;
    follow(
      (event) => {
        const area = host.getBoundingClientRect();
        const step = OVER_STEP[one] * zoom;
        const axis = (center: number, start: number, length: number, own: number): [Side, number] => {
          const at = (center - start) / length;
          const side: Side = at < 1 / 3 ? 'start' : at > 2 / 3 ? 'end' : 'center';
          const gap = side === 'start' ? center - own / 2 - start : side === 'end' ? center + own / 2 - (start + length) : center - (start + length / 2);
          return [side, Math.round(gap / step)];
        };
        const [x, dx] = axis(from.left + from.width / 2 + event.clientX - startX, area.left, area.width, size.width);
        const [y, dy] = axis(from.top + from.height / 2 + event.clientY - startY, area.top, area.height, size.height);
        next = setPlace(now.current.page, id, { over: nudge({ x, y, dx: 0, dy: 0 }, dx, dy) }, now.current.target);
        setDraft(next);
        const dots = (['start', 'center', 'end'] as const).flatMap((row) => (['start', 'center', 'end'] as const).map((column) => [column, row] as const));
        const at = { start: 0, center: 0.5, end: 1 };
        setGuide({
          rects: dots.map(([column, row]) => toStage({ left: area.left + area.width * at[column] - 5, top: area.top + area.height * at[row] - 5, width: 10, height: 10 })),
          active: dots.findIndex(([column, row]) => column === x && row === y),
        });
      },
      (ok) => {
        lifted.current = false;
        setDraft(null);
        setGuide(null);
        if (ok && next) onCommit(next);
      },
    );
  };

  // ——— Розміри ———

  const trackSize = (event: ReactPointerEvent, edge: 'side' | 'bottom') => {
    event.preventDefault();
    event.stopPropagation();
    const id = now.current.selected!;
    const one = now.current.device;
    const board = boardOf(one)!;
    const element = elementOf(board, id)!;
    const parent = parentOf(now.current.page, id);
    const host = parent ? elementOf(board, parent.id)! : null;
    const start = element.getBoundingClientRect();
    const zoom = now.current.scale;
    const flow = parent ? flowOf(parent, one) : 'page';
    const from = { x: event.clientX, y: event.clientY };
    let next: Page | null = null;
    follow(
      (move) => {
        // Палець міг потрапити на ручку, коли гортали сторінку.
        if (!next && Math.hypot(move.clientX - from.x, move.clientY - from.y) < 5) return;
        const { page: current, target: goal } = now.current;
        if (flow === 'grid' && host) {
          const inner = contentRect(host);
          const gap = parseFloat(getComputedStyle(host).columnGap) * zoom;
          const cell = (inner.width - gap * 11) / 12;
          if (edge === 'side') {
            const span = Math.max(1, Math.min(12, Math.round((move.clientX - start.left + gap) / (cell + gap))));
            next = setPlace(current, id, { span }, goal);
            setBadge({ x: move.clientX, y: move.clientY, text: `${span} з 12` });
            setGuide({ rects: Array.from({ length: 12 }, (_, index) => toStage({ left: inner.left + index * (cell + gap), top: inner.top, width: cell, height: inner.height })), active: -1 });
          } else {
            const row = 132 * zoom;
            const rows = Math.max(1, Math.min(6, Math.round((move.clientY - start.top + gap) / (row + gap))));
            next = setPlace(current, id, { rows }, goal);
            setBadge({ x: move.clientX, y: move.clientY, text: rows === 1 ? '1 рядок' : rows < 5 ? `${rows} рядки` : `${rows} рядків` });
          }
        } else if (host) {
          const inner = isOver(find(current, id)!, one) ? host.getBoundingClientRect() : contentRect(host);
          const [width] = nearest(WIDTHS, (move.clientX - start.left) / inner.width);
          next = setWidth(current, id, width, goal);
          setBadge({ x: move.clientX, y: move.clientY, text: width !== 'full' ? width : flow === 'row' ? 'Порівну із сусідами' : 'Уся ширина' });
          // Частки, які не вміщуються праворуч, не малюємо: елемент перейде на новий рядок.
          const marksAt = WIDTHS.filter(([, part]) => start.left + inner.width * part <= inner.left + inner.width + 2);
          setGuide({
            rects: marksAt.map(([, part]) => toStage({ left: start.left + inner.width * part - 1, top: inner.top, width: 2, height: inner.height })),
            active: marksAt.findIndex(([name]) => name === width),
          });
        }
        if (next) setDraft(next);
      },
      (ok) => {
        setDraft(null);
        setBadge(null);
        setGuide(null);
        if (ok && next) onCommit(next);
      },
    );
  };

  // ——— Миша й палець ———

  /** Починає нести елемент. Закріплений поверх рухається вільно, решта шукає місце серед сусідів. */
  const lift = (id: string, one: Device, from: { x: number; y: number }, at: { x: number; y: number }, touch: boolean) => {
    const item = find(now.current.page, id);
    if (!item) return;
    lifted.current = touch;
    swallowClick(touch);
    setHover(null);
    onDevice(one);
    onSelect(id);
    if (isOver(item, one)) trackOver(id, one, from.x, from.y);
    else trackDrag({ id, device: one, ...at, touch });
  };

  /** Натиснули й повели далі за кілька пікселів — це вже перетягування, а не вибір. */
  const grab = (event: ReactPointerEvent, id: string, one: Device) => {
    const from = { x: event.clientX, y: event.clientY };
    const touch = event.pointerType === 'touch';
    const watch = (next: PointerEvent) => {
      if (Math.hypot(next.clientX - from.x, next.clientY - from.y) < 5) return;
      stop();
      lift(id, one, from, { x: next.clientX, y: next.clientY }, touch);
    };
    const stop = listen({ pointermove: watch, pointerup: () => stop(), pointercancel: () => stop() });
  };

  /** Палець гортає сторінку, тому елемент піднімається, лише коли палець трохи затримали на місці. */
  const hold = (event: ReactPointerEvent, id: string, one: Device) => {
    const from = { x: event.clientX, y: event.clientY };
    const timer = setTimeout(() => {
      stop();
      lift(id, one, from, from, true);
    }, 380);
    const stop = listen({
      pointermove: (next) => Math.hypot(next.clientX - from.x, next.clientY - from.y) > 8 && stop(),
      pointerup: () => stop(),
      pointercancel: () => stop(),
      // Другий палець — це вже збільшення сторінки. Перший дотик теж долітає сюди, і на нього не зважаємо.
      pointerdown: (next) => next.isPrimary || stop(),
    }, () => clearTimeout(timer));
  };

  const onPointerDown = (event: ReactPointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || (event.target as HTMLElement).closest('.typing, [data-burger], [data-tool]')) return;
    const hit = under(event.target);
    if (!hit) return;
    // Вибрали картку й потягли за фото в ній — людина несе картку, а не фото.
    const chosen = pathTo(page.items, hit.id).find((item) => item.id === selected)?.id;
    (event.pointerType === 'touch' ? hold : grab)(event, chosen ?? hit.id, hit.device);
  };

  const item = find(shown, selected);
  const path = pathTo(shown.items, selected);
  const parent = path.at(-2);
  const busy = drag !== null || draft !== null || textId !== null;
  const editing: Editing = useStable({ textId, revealId: selected, onText });
  const hoverItem = hover && hover.id !== selected ? find(shown, hover.id) : undefined;
  const parentFlow = parent ? flowOf(parent, device) : 'page';
  const inGrid = parentFlow === 'grid' && item && !isOver(item, device);
  const canSize = item && parent && parent.role !== 'header' && parentFlow !== 'two' && item.kind !== 'line' && item.kind !== 'badge';
  const lastBlock = path[0] && (path[0] === shown.items.at(-1) || path[0].role === 'footer');
  const hidden = item && !marks.selected && !drag ? whyHidden(shown, item.id, device) : null;

  return (
    <div className="canvas">
      <div
        ref={scroller}
        className={`scroller ${drag ? 'is-dragging' : ''} ${selected ? '' : 'shows-focus'}`}
        tabIndex={0}
        role="application"
        aria-label="Полотно сторінки. Стрілки вибирають сусіда, Enter заходить усередину або відкриває текст, Escape повертає назад"
        onPointerDown={onPointerDown}
        onPointerMove={(event) => {
          if (busy || event.pointerType === 'touch' || event.buttons) return;
          const hit = under(event.target);
          setHover((old) => (hit ? (old?.id === hit.id && old.device === hit.device ? old : hit) : null));
        }}
        onPointerLeave={() => setHover(null)}
        // Довге натискання піднімає елемент, а не відкриває меню браузера.
        onContextMenu={(event) => lifted.current && event.preventDefault()}
        onClick={(event) => {
          const at = event.target as HTMLElement;
          if (at.closest('.typing, [data-burger], [data-tool]')) return;
          const hit = under(at);
          if (!hit) return onSelect(null);
          const again = hit.id === selected && hit.device === device;
          onDevice(hit.device);
          onSelect(hit.id);
          if (at.closest('[data-empty]')) onAdd('parts');
          else if (again) onOpen(hit.id);
        }}
      >
        <div ref={stage} className="stage">
          {devices.map((one) => (
            <figure key={one} className={`board ${view === 'both' && one === device ? 'board-active' : ''}`} style={{ width: paperWidth[one] * scale }}>
              {!narrow && <figcaption>{BOARD_NAME[one]}</figcaption>}
              <div className="frame" style={{ height: heights[one] * scale }}>
                <div data-board={one} className="paper" style={{ width: paperWidth[one], transform: scale === 1 ? 'none' : `scale(${scale})` }}>
                  <Paper page={shown} photos={photos} device={one} editing={editing} />
                </div>
              </div>
            </figure>
          ))}

          <div className="overlay">
            {guide?.rects.map((rect, index) => (
              <i key={index} className={`guide ${rect.width === 10 ? 'guide-dot' : rect.width === 2 ? 'guide-line' : 'guide-column'} ${index === guide.active ? 'guide-active' : ''}`} style={rect} />
            ))}
            {!busy && marks.hover && hoverItem && (
              <div className={`mark mark-hover ${atEdge(marks.hover)}`} style={marks.hover}>
                <span className={`tag ${tagSide(marks.hover)}`}>{titleOf(hoverItem)}</span>
              </div>
            )}
            {!drag && marks.parent && <div className={`mark mark-parent ${atEdge(marks.parent)}`} style={marks.parent} />}
            {!drag && marks.twins.map((rect, index) => <div key={index} className="mark mark-twin" style={rect} />)}
            {!busy && marks.covered.map(({ id, rect }) => (
              <span key={id + rect.left} className="warn-chip" style={{ left: rect.left + rect.width / 2, top: rect.top + rect.height }}>
                <Icon name="warn" /> Закриває текст
              </span>
            ))}
            {!busy && marks.block && !lastBlock && (
              <button type="button" data-tool className="add-here" style={{ left: marks.block.left + marks.block.width / 2, top: marks.block.top + marks.block.height }} onClick={() => onAdd('blocks')}>
                <Icon name="plus" /> Блок
              </button>
            )}
            {item && marks.selected && !drag && (
              <div className={`mark mark-selected ${textId ? 'mark-typing' : ''} ${atEdge(marks.selected)}`} style={marks.selected}>
                {!textId && (
                  <div className={`tag tag-grab ${tagSide(marks.selected)} ${marks.selected.left + tagWidth(titleOf(item)) > room ? 'tag-right' : ''}`} data-tool>
                    <span
                      title="Тягни, щоб перенести"
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.preventDefault();
                        event.stopPropagation();
                        grab(event, item.id, device);
                      }}
                    >
                      <Icon name="grip" /> {titleOf(item)}
                    </span>
                    {parent && <button type="button" aria-label={`Вибрати «${titleOf(parent)}», де це лежить`} title={`Вибрати «${titleOf(parent)}», Esc`} onClick={() => onSelect(parent.id)}><Icon name="parent" /></button>}
                  </div>
                )}
                {!textId && canSize && <button type="button" data-tool className="handle handle-side" aria-label="Тягни, щоб змінити ширину" onPointerDown={(event) => trackSize(event, 'side')} />}
                {!textId && inGrid && <button type="button" data-tool className="handle handle-bottom" aria-label="Тягни, щоб змінити висоту" onPointerDown={(event) => trackSize(event, 'bottom')} />}
              </div>
            )}
            {drag?.id && marks.selected && <div className="mark mark-lifted" style={marks.selected} />}
            {drag?.drop && <DropMarks drop={drag.drop} host={drag.drop.hostId ? elementOf(boardOf(drag.device)!, drag.drop.hostId) : null} toStage={toStage} />}
          </div>
        </div>

        {page.items.length === 0 ? (
          <div className="start" data-tool>
            <h2>Сторінка порожня</h2>
            <p>Почни з готового блока й заміни в ньому слова та фото. Або додай порожній і збери все самостійно.</p>
            <button type="button" className="main-button" onClick={() => onAdd('blocks')}>Вибрати блок</button>
          </div>
        ) : (
          <button type="button" data-tool className="add-end" onClick={() => { onSelect(null); onAdd('blocks'); }}><Icon name="plus" /> Додати блок</button>
        )}
      </div>
      {drag?.drop && (
        <div className={`drop-text ${drag.touch ? 'drop-text-top' : ''} ${drag.drop.spot ? '' : 'drop-no'}`} style={drag.touch ? undefined : { left: Math.min(drag.x + 14, innerWidth - 300), top: Math.max(8, drag.y - 40) }}>{drag.drop.text}</div>
      )}
      {badge && <div className="drop-text" style={{ left: Math.min(badge.x + 14, innerWidth - 170), top: badge.y - 40 }}>{badge.text}</div>}
      {hidden && (
        <p className="not-seen">
          «{titleOf(item!)}» {hidden.text}
          {hidden.show && <button type="button" onClick={() => onCommit(hidden.show!)}>Показати</button>}
        </p>
      )}
    </div>
  );
}

/** Чому вибраного не видно і як це виправити. */
function whyHidden(page: Page, id: string, device: Device): { text: string; show?: Page } {
  const path = pathTo(page.items, id);
  const off = path.find((one) => one.content.off);
  if (off) return { text: 'сховано в цій картці', show: setContent(page, off.id, { off: false }) };
  const away = device === 'phone' && path.find((one) => seen(one, 'phone').place.onPhone === 'hide');
  if (away) return { text: 'сховано на телефоні', show: setPlace(page, away.id, { onPhone: 'auto' }, 'both') };
  return { text: 'тут не видно' };
}

function DropMarks({ drop, host, toStage }: { drop: Drop; host: HTMLElement | null; toStage: (rect: Rect) => Rect }) {
  return (
    <>
      {host && <div className="mark mark-host" style={toStage(host.getBoundingClientRect())} />}
      {drop.area && <div className="drop-area" style={toStage(drop.area)} />}
      {drop.line && <div className="drop-line" style={toStage(drop.line)} />}
    </>
  );
}

/** Напис стоїть над рамкою. Угорі сторінки місця нема: у великого він усередині, у малого — під ним. */
const tagSide = (rect: Rect) => (rect.top > 46 ? '' : rect.height > 120 ? 'tag-inside' : 'tag-below');

/** Приблизна ширина напису: біля правого краю він росте ліворуч, щоб не вилізти за екран. */
const tagWidth = (title: string) => title.length * 8 + 76;

/** Блок на всю ширину: рамка ззовні сховалася б за краєм екрана, тому вона всередині. */
const atEdge = (rect: Rect) => (rect.left < 3 ? 'mark-inset' : '');

/** Той самий об’єкт, поки значення ті самі: інакше полотно перемальовується від кожного руху миші. */
function useStable(value: Editing): Editing {
  const ref = useRef(value);
  if (ref.current.textId !== value.textId || ref.current.revealId !== value.revealId || ref.current.onText !== value.onText) ref.current = value;
  return ref.current;
}

/** Слухає вікно, доки не скажуть досить. */
function listen(events: Partial<Record<'pointermove' | 'pointerup' | 'pointercancel' | 'pointerdown', (event: PointerEvent) => void>>, onStop?: () => void): () => void {
  const list = Object.entries(events) as ['pointermove', (event: PointerEvent) => void][];
  list.forEach(([name, run]) => window.addEventListener(name, run));
  return () => {
    list.forEach(([name, run]) => window.removeEventListener(name, run));
    onStop?.();
  };
}

/** Після перетягування браузер ще шле натискання. Воно не має нічого вибирати. */
function swallowClick(touch: boolean) {
  const stop = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  // Після пальця натискання приходить із запізненням.
  window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', stop, { capture: true }), touch ? 350 : 0), { once: true });
}

function follow(onMove: (event: PointerEvent) => void, onEnd: (ok: boolean) => void) {
  const finish = (ok: boolean) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    onEnd(ok);
  };
  const up = () => finish(true);
  const cancel = () => finish(false);
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    finish(false);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
}

/** Зменшена копія елемента під курсором: видно, що саме несеш. */
function makeGhost(element: HTMLElement | null, scale: number): { node: HTMLElement; width: number; height: number } | null {
  if (!element) return null;
  const site = element.closest<HTMLElement>('.site')!;
  const small = Math.min(scale, 200 / element.offsetWidth, 150 / element.offsetHeight);
  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  const shell = site.cloneNode(false) as HTMLElement;
  shell.style.cssText = `${site.style.cssText};width:${element.offsetWidth}px;background:none;overflow:visible;container-type:normal;transform:scale(${small});transform-origin:0 0`;
  const copy = element.cloneNode(true) as HTMLElement;
  copy.style.cssText += `;position:relative;inset:auto;margin:0;translate:none;max-width:none;width:${element.offsetWidth + 2}px;height:${element.offsetHeight}px`;
  shell.append(copy);
  ghost.append(shell);
  document.body.append(ghost);
  return { node: ghost, width: element.offsetWidth * small, height: element.offsetHeight * small };
}

/** Текст, на який налазить закріплений елемент. Порожнє місце поруч із текстом не рахуємо. */
function coveredText(over: HTMLElement, paper: HTMLElement): string | null {
  const top = over.getBoundingClientRect();
  for (const words of paper.querySelectorAll<HTMLElement>('[data-kind="text"] span, [data-kind="button"] span')) {
    if (over.contains(words)) continue;
    for (const line of words.getClientRects()) {
      const wide = Math.min(top.right, line.right) - Math.max(top.left, line.left);
      const tall = Math.min(top.bottom, line.bottom) - Math.max(top.top, line.top);
      if (wide > 3 && tall > 5) return (words.textContent ?? '').slice(0, 26).trim();
    }
  }
  return null;
}
