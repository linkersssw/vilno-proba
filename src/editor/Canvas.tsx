// Полотно: сторінка в масштабі, вибір, перетягування, розміри.

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { find, insert, move, parentOf, pathTo, phoneOrder, setContent, setPlace } from '../core/actions.ts';
import { OVER_STEP } from '../core/looks.ts';
import { flowOf, fresh, isOver, seen, type Device, type Kind, type Over, type Page, type Side, type Width } from '../core/model.ts';
import { Site, type Editing } from '../core/Site.tsx';
import { contentRect, elementOf, findDrop, pickId, type Drop, type Rect } from './drop.ts';
import { titleOf } from './state.ts';
import { Icon } from './ui.tsx';

export type View = Device | 'both';
const WIDTH: Record<Device, number> = { desktop: 1200, phone: 390 };
const BOARD_NAME: Record<Device, string> = { desktop: 'Комп’ютер', phone: 'Телефон' };

const WIDTHS: [Width, number][] = [['1/4', 0.25], ['1/3', 1 / 3], ['1/2', 0.5], ['2/3', 2 / 3], ['3/4', 0.75], ['full', 1]];
const nearest = <T,>(list: [T, number][], value: number) => list.reduce((best, one) => (Math.abs(one[1] - value) < Math.abs(best[1] - value) ? one : best));

export interface PanelDrag {
  kind: Kind;
  x: number;
  y: number;
}

interface Props {
  page: Page;
  view: View;
  device: Device;
  selected: string | null;
  panelDrag: PanelDrag | null;
  onPanelDragEnd: () => void;
  onDevice: (device: Device) => void;
  onSelect: (id: string | null) => void;
  onCommit: (page: Page, options?: { select?: string | null; tag?: string }) => void;
  onDone: (what: 'moved' | 'over' | 'resized') => void;
  /** Яким елементам на якому пристрої закрито текст. */
  onCovered: (covered: Record<string, string>) => void;
}

interface Drag {
  id: string | null;
  device: Device;
  kind: Kind;
  name: string;
  x: number;
  y: number;
  drop: Drop | null;
}

interface Marks {
  selected: Rect | null;
  parent: Rect | null;
  hover: Rect | null;
  /** Колонки сітки або частки ширини, поки міняють розмір. */
  covered: { id: string; rect: Rect }[];
}

const NO_MARKS: Marks = { selected: null, parent: null, hover: null, covered: [] };

const Paper = memo(function Paper({ page, device, editing }: { page: Page; device: Device; editing: Editing }) {
  return <Site page={page} device={device} editing={editing} />;
});

export function Canvas(props: Props) {
  const { page, view, device, selected, panelDrag, onPanelDragEnd, onDevice, onSelect, onCommit, onDone, onCovered } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(900);
  const [heights, setHeights] = useState<Record<Device, number>>({ desktop: 0, phone: 0 });
  const [draft, setDraft] = useState<Page | null>(null);
  const [hover, setHover] = useState<{ id: string; device: Device } | null>(null);
  const [textId, setTextId] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [badge, setBadge] = useState<{ x: number; y: number; text: string } | null>(null);
  const [guide, setGuide] = useState<{ rects: Rect[]; active: number } | null>(null);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);

  const shown = draft ?? page;
  const devices: Device[] = view === 'both' ? ['desktop', 'phone'] : [view];
  const total = devices.reduce((sum, one) => sum + WIDTH[one], 0);
  const scale = Math.min(1, (room - (devices.length - 1) * 36) / total);

  // Обробники живуть довше за один показ, тому беруть свіже звідси.
  const now = useRef({ page, shown, device, selected, scale, textId });
  now.current = { page, shown, device, selected, scale, textId };

  const boardOf = useCallback((one: Device) => stage.current?.querySelector<HTMLElement>(`[data-board="${one}"]`) ?? null, []);

  const toStage = useCallback((rect: Rect): Rect => {
    const origin = stage.current!.getBoundingClientRect();
    return { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height };
  }, []);

  useLayoutEffect(() => {
    const node = scroller.current!;
    const watch = new ResizeObserver(() => {
      const css = getComputedStyle(node);
      setRoom(node.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
    });
    watch.observe(node);
    return () => watch.disconnect();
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
    const next: Marks = {
      selected: rect(board, id),
      parent: rect(board, id ? parentOf(current, id)?.id : null),
      hover: hover ? rect(boardOf(hover.device), hover.id) : null,
      covered,
    };
    setMarks((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    onCovered(report);
  }, [boardOf, toStage, hover, onCovered]);

  useLayoutEffect(measure, [measure, shown, device, selected, scale, view, heights, textId]);

  useEffect(() => {
    const watch = new ResizeObserver(() => {
      const next = { desktop: boardOf('desktop')?.offsetHeight ?? 0, phone: boardOf('phone')?.offsetHeight ?? 0 };
      setHeights((old) => (old.desktop === next.desktop && old.phone === next.phone ? old : next));
      measure();
    });
    stage.current!.querySelectorAll('[data-board]').forEach((node) => watch.observe(node));
    return () => watch.disconnect();
  }, [view, boardOf, measure]);

  // Вибране з дерева чи клавіатурою має бути видно.
  useEffect(() => {
    const board = boardOf(device);
    const element = board && selected ? elementOf(board, selected) : null;
    if (!element) return;
    const box = scroller.current!.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    if (rect.bottom < box.top + 40 || rect.top > box.bottom - 40) {
      scroller.current!.scrollTop += rect.top - box.top - 60;
    }
  }, [selected, device, view, boardOf]);

  const onText = useCallback(
    (id: string, text: string) => {
      setTextId(null);
      if (find(now.current.page, id)?.content.text !== text) onCommit(setContent(now.current.page, id, { text }));
    },
    [onCommit],
  );

  /** Що лежить під курсором і на якому пристрої. */
  const under = (target: EventTarget | null): { id: string; device: Device } | null => {
    const element = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-id]');
    const board = element?.closest<HTMLElement>('[data-board]');
    return element && board ? { id: element.dataset.id!, device: board.dataset.board as Device } : null;
  };

  // ——— Перетягування ———

  const trackDrag = useCallback(
    (start: { id: string | null; kind: Kind; name: string; device: Device; x: number; y: number; onEnd?: () => void }) => {
      const point = { x: start.x, y: start.y };
      const ghost = makeGhost(start.id ? elementOf(boardOf(start.device)!, start.id) : null, now.current.scale);
      let drop: Drop | null = null;
      let frame = 0;
      let one = start.device;

      const update = () => {
        // Новий елемент ще нічий: його кидають на той екран, над яким він зараз.
        const below = start.id ? null : document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>('[data-board]');
        if (below) one = below.dataset.board as Device;
        const board = boardOf(one);
        if (!board) return;
        drop = findDrop({ board, page: now.current.page, device: one, id: start.id, kind: start.kind, x: point.x, y: point.y });
        ghost?.style.setProperty('transform', `translate(${point.x + 14}px, ${point.y + 14}px)`);
        setDrag({ id: start.id, device: one, kind: start.kind, name: start.name, ...point, drop });
      };
      // Біля краю полотно гортається саме, інакше до сусіднього блока не дотягнутися.
      const roll = () => {
        const box = scroller.current!.getBoundingClientRect();
        const up = box.top + 70 - point.y;
        const down = point.y - (box.bottom - 70);
        const speed = up > 0 ? -up : down > 0 ? down : 0;
        if (speed && point.x > box.left && point.x < box.right) {
          scroller.current!.scrollTop += Math.max(-16, Math.min(16, speed / 4));
          update();
        }
        frame = requestAnimationFrame(roll);
      };
      const onMove = (event: PointerEvent) => {
        point.x = event.clientX;
        point.y = event.clientY;
        update();
      };
      const finish = (event: Event) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('keydown', onKey, true);
        cancelAnimationFrame(frame);
        ghost?.remove();
        setDrag(null);
        start.onEnd?.();
        if (event.type !== 'pointerup' || !drop?.spot) return;
        const { page: current } = now.current;
        const spot = drop.spot;
        if (spot.type === 'order') {
          onCommit(phoneOrder(current, spot.parentId, start.id!, spot.beforeId), { select: start.id });
        } else if (start.id) onCommit(move(current, start.id, spot), { select: start.id });
        else {
          const item = fresh(start.kind);
          onDevice(one);
          onCommit(insert(current, item, spot), { select: item.id });
        }
        onDone('moved');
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
    [boardOf, onCommit, onDone, onDevice],
  );

  useEffect(() => {
    if (!panelDrag) return;
    trackDrag({ id: null, kind: panelDrag.kind, name: '', device: now.current.device, x: panelDrag.x, y: panelDrag.y, onEnd: onPanelDragEnd });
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
          return [side, Math.max(-12, Math.min(12, Math.round(gap / step)))];
        };
        const [x, dx] = axis(from.left + from.width / 2 + event.clientX - startX, area.left, area.width, size.width);
        const [y, dy] = axis(from.top + from.height / 2 + event.clientY - startY, area.top, area.height, size.height);
        const over: Over = { x, y, dx, dy };
        next = setPlace(now.current.page, id, { over }, one);
        setDraft(next);
        const dots = (['start', 'center', 'end'] as const).flatMap((row) => (['start', 'center', 'end'] as const).map((column) => [column, row] as const));
        const at = { start: 0, center: 0.5, end: 1 };
        setGuide({
          rects: dots.map(([column, row]) => toStage({ left: area.left + area.width * at[column] - 5, top: area.top + area.height * at[row] - 5, width: 10, height: 10 })),
          active: dots.findIndex(([column, row]) => column === x && row === y),
        });
      },
      (ok) => {
        setDraft(null);
        setGuide(null);
        if (ok && next) {
          onCommit(next);
          onDone('over');
        }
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
    let next: Page | null = null;
    follow(
      (move) => {
        const { page: current } = now.current;
        if (flow === 'grid' && host) {
          const inner = contentRect(host);
          const gap = parseFloat(getComputedStyle(host).columnGap) * zoom;
          const cell = (inner.width - gap * 11) / 12;
          if (edge === 'side') {
            const span = Math.max(1, Math.min(12, Math.round((move.clientX - start.left + gap) / (cell + gap))));
            next = setPlace(current, id, { span }, one);
            setBadge({ x: move.clientX, y: move.clientY, text: `${span} з 12` });
            setGuide({ rects: Array.from({ length: 12 }, (_, index) => toStage({ left: inner.left + index * (cell + gap), top: inner.top, width: cell, height: inner.height })), active: -1 });
          } else {
            const row = 132 * zoom;
            const rows = Math.max(1, Math.min(6, Math.round((move.clientY - start.top + gap) / (row + gap))));
            next = setPlace(current, id, { rows }, one);
            setBadge({ x: move.clientX, y: move.clientY, text: rows === 1 ? '1 рядок' : rows < 5 ? `${rows} рядки` : `${rows} рядків` });
          }
        } else if (edge === 'bottom') {
          const screen = 800 * zoom;
          const [height] = nearest<'auto' | 'half' | 'full'>([['auto', 0.18], ['half', 0.5], ['full', 1]], (move.clientY - start.top) / screen);
          next = setPlace(current, id, { height }, one);
          setBadge({ x: move.clientX, y: move.clientY, text: { auto: 'За вмістом', half: 'Пів екрана', full: 'Весь екран' }[height] });
        } else if (host) {
          const inner = isOver(find(current, id)!, one) ? host.getBoundingClientRect() : contentRect(host);
          const [width] = nearest(WIDTHS, (move.clientX - start.left) / inner.width);
          next = setPlace(current, id, { width }, one);
          setBadge({ x: move.clientX, y: move.clientY, text: width === 'full' ? 'Уся ширина' : width });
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
        if (ok && next) {
          onCommit(next);
          onDone('resized');
        }
      },
    );
  };

  // ——— Миша й палець ———

  /** Натиснули й повели далі за кілька пікселів — це вже перетягування, а не вибір. */
  const grab = (event: ReactPointerEvent, id: string, one: Device) => {
    const from = { x: event.clientX, y: event.clientY };
    const watch = (move: PointerEvent) => {
      if (Math.hypot(move.clientX - from.x, move.clientY - from.y) < 5) return;
      stop();
      const item = find(now.current.page, id);
      if (!item) return;
      swallowClick();
      setHover(null);
      onDevice(one);
      onSelect(id);
      if (isOver(item, one)) trackOver(id, one, from.x, from.y);
      else trackDrag({ id, kind: item.kind, name: titleOf(item), device: one, x: move.clientX, y: move.clientY });
    };
    const stop = () => {
      window.removeEventListener('pointermove', watch);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', watch);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  const onPointerDown = (event: ReactPointerEvent) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('.typing, [data-burger]')) return;
    const hit = under(event.target);
    // Пальцем полотно гортають, а тягнуть за ручку біля вибраного.
    if (!hit || event.pointerType === 'touch') return;
    const chosen = now.current.selected;
    const inside = chosen && pathTo(page.items, hit.id).some((item) => item.id === chosen);
    grab(event, inside ? chosen : event.ctrlKey || event.metaKey ? hit.id : pickId(page, hit.id, chosen), hit.device);
  };

  const item = find(shown, selected);
  const parent = selected ? parentOf(shown, selected) : undefined;
  const dragging = drag !== null || draft !== null;
  const editing: Editing = useStable({ textId, revealId: selected, onText });
  const hoverItem = hover && hover.id !== selected ? find(shown, hover.id) : undefined;
  const inGrid = parent && flowOf(parent, device) === 'grid' && item && !isOver(item, device);
  const isHeaderKid = parent?.role === 'header';

  return (
    <div
      ref={scroller}
      className={`scroller ${drag ? 'is-dragging' : ''} ${selected ? '' : 'shows-focus'}`}
      tabIndex={0}
      role="application"
      aria-label="Полотно сторінки. Стрілки вибирають сусіда, Enter заходить усередину, Escape повертає назад"
      onPointerDown={onPointerDown}
      onPointerMove={(event) => {
        if (dragging || event.pointerType === 'touch' || event.buttons) return;
        const hit = under(event.target);
        const id = hit ? (event.ctrlKey || event.metaKey ? hit.id : pickId(page, hit.id, selected)) : null;
        setHover((old) => (id && hit ? (old?.id === id && old.device === hit.device ? old : { id, device: hit.device }) : null));
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('.typing, [data-burger], [data-tool]')) return;
        const hit = under(target);
        if (!hit) return onSelect(null);
        onDevice(hit.device);
        // Другий клац подвійного натискання опрацьовує onDoubleClick.
        if (event.detail > 1) return;
        onSelect(event.ctrlKey || event.metaKey ? hit.id : pickId(page, hit.id, selected));
      }}
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest('.typing, [data-burger], [data-tool]')) return;
        const hit = under(event.target);
        const found = hit && find(page, hit.id);
        if (!found) return;
        onSelect(found.id);
        if (found.content.text !== undefined) setTextId(found.id);
      }}
    >
      <div ref={stage} className="stage">
        {devices.map((one) => (
          <figure key={one} className={`board ${view === 'both' && one === device ? 'board-active' : ''}`} style={{ width: WIDTH[one] * scale }}>
            <figcaption>{BOARD_NAME[one]}</figcaption>
            <div className="frame" style={{ height: heights[one] * scale }}>
              <div data-board={one} className="paper" style={{ width: WIDTH[one], transform: `scale(${scale})` }}>
                <Paper page={shown} device={one} editing={editing} />
              </div>
            </div>
          </figure>
        ))}

        <div className="overlay">
          {guide?.rects.map((rect, index) => (
            <i key={index} className={`guide ${rect.width === 10 ? 'guide-dot' : rect.width === 2 ? 'guide-line' : 'guide-column'} ${index === guide.active ? 'guide-active' : ''}`} style={rect} />
          ))}
          {!dragging && marks.hover && hoverItem && (
            <div className="mark mark-hover" style={marks.hover}>
              <span className={`tag ${tagSide(marks.hover)}`}>{titleOf(hoverItem)}</span>
            </div>
          )}
          {!drag && marks.parent && <div className="mark mark-parent" style={marks.parent} />}
          {!drag && marks.covered.map(({ id, rect }) => (
            <span key={id + rect.left} className="warn-chip" style={{ left: rect.left + rect.width / 2, top: rect.top + rect.height }}>
              <Icon name="warn" /> Закриває текст
            </span>
          ))}
          {item && marks.selected && !drag && (
            <div className={`mark mark-selected ${textId ? 'mark-typing' : ''}`} style={marks.selected}>
              {!textId && (
                <span
                  className={`tag tag-grab ${tagSide(marks.selected)}`}
                  data-tool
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
              )}
              {!textId && parent && !isHeaderKid && item.kind !== 'line' && !(device === 'phone' && flowOf(parent, 'phone') === 'two') && (
                <button type="button" data-tool className="handle handle-side" aria-label="Тягни, щоб змінити ширину" onPointerDown={(event) => trackSize(event, 'side')} />
              )}
              {!textId && (inGrid || (item.kind === 'box' && !isHeaderKid && item.role !== 'header')) && (
                <button type="button" data-tool className="handle handle-bottom" aria-label="Тягни, щоб змінити висоту" onPointerDown={(event) => trackSize(event, 'bottom')} />
              )}
            </div>
          )}
          {drag?.drop && <DropMarks drop={drag.drop} host={drag.drop.hostId ? elementOf(boardOf(drag.device)!, drag.drop.hostId) : null} toStage={toStage} />}
        </div>
      </div>
      {drag?.drop && (
        <div className={`drop-text ${drag.drop.spot ? '' : 'drop-no'}`} style={{ left: Math.min(drag.x + 14, innerWidth - 300), top: Math.max(8, drag.y - 40) }}>{drag.drop.text}</div>
      )}
      {badge && <div className="drop-text" style={{ left: Math.min(badge.x + 14, innerWidth - 140), top: badge.y - 40 }}>{badge.text}</div>}
      {item && !marks.selected && !drag && (
        <p className="not-seen">{seen(item, device).place.onPhone === 'hide' ? `«${titleOf(item)}» сховано на телефоні` : `«${titleOf(item)}» тут не видно`}</p>
      )}
    </div>
  );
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

/** Той самий об’єкт, поки значення ті самі: інакше полотно перемальовується від кожного руху миші. */
function useStable(value: Editing): Editing {
  const ref = useRef(value);
  if (ref.current.textId !== value.textId || ref.current.revealId !== value.revealId || ref.current.onText !== value.onText) ref.current = value;
  return ref.current;
}

/** Після перетягування браузер ще шле натискання. Воно не має нічого вибирати. */
function swallowClick() {
  const stop = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0), { once: true });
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
function makeGhost(element: HTMLElement | null, scale: number): HTMLElement | null {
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
  return ghost;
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
