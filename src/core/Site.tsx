// Показ сторінки. Той самий код малює і полотно редактора, і готовий сайт.

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { linkOf } from './link.ts';
import { OVER_STEP, PHOTOS, SPACE, siteVars, type PhotoBook } from './looks.ts';
import { flowOf, headerSpot, inFlow, isOver, ordered, seen, widthOf, type Device, type Flow, type Item, type Look, type Page, type Place, type Side } from './model.ts';
import './site.css';

/** Що додає редактор. Готовий сайт цього не отримує. */
export interface Editing {
  textId: string | null;
  /** Вибраний елемент: якщо він у меню телефону, меню треба відкрити. */
  revealId: string | null;
  onText: (id: string, text: string) => void;
}

interface View {
  device: Device;
  photos: PhotoBook;
  editing?: Editing | undefined;
}

const ViewContext = createContext<View>({ device: 'desktop', photos: PHOTOS });

interface Parent {
  flow: Flow | 'page';
  gap: string;
  /** Скільки контейнерів ділять ряд порівну. */
  shares: number;
}

const FRACTION: Record<string, string> = { '1/4': 'w-1-4', '1/3': 'w-1-3', '1/2': 'w-1-2', '2/3': 'w-2-3', '3/4': 'w-3-4', full: 'w-full' };
const FLEX: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' };
const TEXT_SIDE = { start: 'left', center: 'center', end: 'right' } as const;
const FOCUS: Record<Side, string> = { start: '0%', center: '50%', end: '100%' };
const INNER = { narrow: 720, normal: 1120, wide: 4000 };

/** Місце самого елемента серед сусідів. */
function spot(item: Item, place: Place, look: Look, parent: Parent, device: Device): { className: string; style: CSSProperties } {
  const style: CSSProperties = {};
  if (look.tilt) style.rotate = `${look.tilt * 6}deg`;

  if (isOver(item, device) && place.over) {
    const { x, y, dx, dy } = place.over;
    const step = OVER_STEP[device];
    style.position = 'absolute';
    style.zIndex = 3;
    if (x === 'end') style.right = -dx * step;
    else style.left = x === 'center' ? `calc(50% + ${dx * step}px)` : dx * step;
    if (y === 'end') style.bottom = -dy * step;
    else style.top = y === 'center' ? `calc(50% + ${dy * step}px)` : dy * step;
    if (x === 'center' || y === 'center') style.translate = `${x === 'center' ? '-50%' : '0'} ${y === 'center' ? '-50%' : '0'}`;
    if (place.width === 'auto') return { className: 'hug', style };
    style.width = 'calc(100% * var(--f))';
    return { className: FRACTION[place.width]!, style };
  }

  if (parent.flow === 'page') return { className: '', style };

  if (parent.flow === 'grid') {
    style.gridColumn = `span ${place.span}`;
    style.gridRow = `span ${place.rows}`;
    return { className: 'cell', style };
  }

  const column = parent.flow === 'column';
  if (place.before !== 'none') {
    const margin = place.before === 'edge' ? 'auto' : place.before === 'some' ? SPACE[2] : SPACE[4];
    if (column) style.marginTop = margin;
    else style.marginLeft = margin;
  }
  if (place.side !== 'auto') {
    if (column) style.alignSelf = FLEX[place.side]!;
    if (item.kind === 'text') style.textAlign = TEXT_SIDE[place.side];
  }

  const width = widthOf(item, parent.flow, device);
  if (width === 'auto') return { className: 'hug', style };
  if (width === 'share') {
    const many = item.kind === 'box' && parent.shares > 2;
    return { className: `share ${many ? 'many' : ''}`, style: many ? ({ ...style, '--gap': parent.gap } as CSSProperties) : style };
  }
  // Проміжки теж займають місце, тому від частки віднімаємо її частину проміжку. Сота пікселя — запас на округлення.
  style.width = column ? 'calc(100% * var(--f))' : `calc(100% * var(--f) - ${parent.gap} * (1 - var(--f)) - 0.01px)`;
  return { className: `${FRACTION[width]} ${parent.flow === 'row' && item.kind === 'box' ? 'part' : ''}`, style };
}

/** Як контейнер тримає вміст. */
function inside(item: Item, place: Place, parent: Parent, device: Device): CSSProperties {
  const flow = flowOf(item, device);
  const pad = SPACE[place.pad];
  const style: CSSProperties = { gap: SPACE[place.gap] };
  if (parent.flow === 'page') {
    style.paddingBlock = pad;
    style.paddingInline = `max(var(--gutter), (100% - ${INNER[place.inner]}px) / 2)`;
  } else style.padding = pad;
  if (place.height !== 'auto') style.minHeight = `calc(var(--screen) * ${place.height === 'half' ? 0.5 : 1})`;

  if (flow === 'grid') {
    style.display = 'grid';
    return style;
  }
  style.display = 'flex';
  // Край людина вибрала для свого режиму, а на телефоні ряд міг стати стовпчиком. «Ліворуч» і там має лишитися ліворуч.
  const own = place.mode === 'column';
  const across = own ? place.align : place.along;
  const down = own ? place.along : place.align;
  if (flow === 'column') {
    style.flexDirection = 'column';
    style.alignItems = FLEX[across]!;
    style.textAlign = across === 'stretch' ? 'left' : TEXT_SIDE[across];
    if (own) style.justifyContent = FLEX[down]!;
  } else {
    style.flexWrap = 'wrap';
    style.alignItems = flow === 'two' ? 'stretch' : FLEX[down]!;
    style.justifyContent = FLEX[across === 'stretch' ? 'start' : across]!;
  }
  return style;
}

function paint(item: Item, look: Look, photos: PhotoBook): { className: string; style: CSSProperties } {
  const style: CSSProperties = {};
  if (look.fill === 'photo') {
    const photo = photos[item.content.photo ?? ''];
    const veil = look.shade === 'none' ? 0 : look.shade === 'some' ? 0.42 : 0.7;
    const shade = `color-mix(in srgb, var(--dark) ${veil * 100}%, transparent)`;
    style.backgroundImage = photo ? `linear-gradient(${shade}, ${shade}), url("${photo.url}")` : 'linear-gradient(165deg, color-mix(in srgb, var(--accent) 55%, var(--dark)), var(--dark) 72%)';
    style.backgroundPosition = `${FOCUS[look.focusX]} ${FOCUS[look.focusY]}`;
  }
  return { className: `fill-${look.fill} corners-${look.corners} shadow-${look.shadow}`, style };
}

function Words({ item, className, multiline }: { item: Item; className?: string; multiline: boolean }) {
  const { editing } = useContext(ViewContext);
  const ref = useRef<HTMLSpanElement>(null);
  const active = editing?.textId === item.id;

  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    node.focus({ preventScroll: true });
    getSelection()?.selectAllChildren(node);
  }, [active]);

  // Порожній текст не має висоти, і в редакторі до нього було б не дотягнутися.
  if (!active && editing && !item.content.text?.trim()) return <span className="blank">Порожньо</span>;
  if (!active) return <span className={className}>{item.content.text}</span>;
  return (
    <span
      // Інший ключ дає чистий вузол: React не сперечається з тим, що набрала людина.
      key="editing"
      ref={ref}
      className={`${className ?? ''} typing`}
      role="textbox"
      aria-label="Текст елемента"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onBlur={(event) => editing.onText(item.id, event.currentTarget.innerText.replace(/\n$/, ''))}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape' || (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey))) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    >
      {item.content.text}
    </span>
  );
}

const TAG = { huge: 'h1', title: 'h2', heading: 'h3', lead: 'p', body: 'p', small: 'p' } as const;

/** Посилання працює лише на готовому сайті, у редакторі натискання вибирає. */
function goTo(to: string) {
  return (event: MouseEvent) => {
    event.preventDefault();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    event.currentTarget.closest('.site')?.querySelector(`[data-id="${CSS.escape(to)}"]`)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  };
}

/** Місце під фото, якого ще немає: малюнок у кольорах сайту, щоб заготовка не виглядала поламаною. */
function NoPhoto() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="286" cy="96" r="38" />
      <path d="M0 236 118 128l96 92 62-54 124 108v26H0z" />
      <path d="M0 268 96 206l110 62 92-40 102 46v26H0z" />
    </svg>
  );
}

function Part({ item, parent, push }: { item: Item; parent: Parent; push?: boolean }) {
  const { device, photos, editing } = useContext(ViewContext);
  const { place, look } = seen(item, device);
  const own = spot(item, place, look, parent, device);
  if (push) own.style.marginLeft = 'auto';
  if (item.content.off || (device === 'phone' && parent.flow !== 'page' && place.onPhone === 'hide')) return null;

  const data = { 'data-id': item.id, 'data-kind': item.kind, ...(isOver(item, device) ? { 'data-over': '' } : {}) };
  // У редакторі натискання вибирає, тому посилання працюють лише на готовому сайті.
  const link = editing ? null : linkOf(item.content);
  const go = link && { href: link.href, ...(link.to ? { onClick: goTo(link.to) } : {}), ...(link.newTab ? { target: '_blank', rel: 'noopener' } : {}) };

  switch (item.kind) {
    case 'text': {
      const Tag = TAG[look.text];
      const words = <Words item={item} multiline />;
      return (
        <Tag {...data} className={`text text-${look.text} color-${look.color} ${own.className}`} style={own.style}>
          {go ? <a {...go}>{words}</a> : words}
        </Tag>
      );
    }
    case 'button': {
      const className = `button button-${look.button} ${own.className}`;
      const words = <Words item={item} multiline={false} />;
      if (go) return <a {...data} {...go} className={className} style={own.style}>{words}</a>;
      if (editing) return <span {...data} className={className} style={own.style}>{words}</span>;
      return <button {...data} type="button" className={className} style={own.style}>{words}</button>;
    }
    case 'badge':
      return (
        <span {...data} className={`badge fill-${look.fill} shadow-${look.shadow} ${own.className}`} style={own.style}>
          <Words item={item} multiline={false} />
        </span>
      );
    case 'photo': {
      const photo = photos[item.content.photo ?? ''];
      const className = `photo ratio-${look.ratio} corners-${look.corners} shadow-${look.shadow} ${own.className}`;
      if (!photo) return <span {...data} className={`${className} photo-none`} style={own.style}><NoPhoto /></span>;
      const style = { ...own.style, objectPosition: `${FOCUS[look.focusX]} ${FOCUS[look.focusY]}` };
      return <img {...data} className={className} style={style} src={photo.url} alt={item.content.alt ?? (photo.own ? '' : photo.name)} draggable={false} />;
    }
    case 'line':
      return <hr {...data} className={`line ${own.className}`} style={own.style} />;
    case 'box': {
      if (item.role === 'header' && parent.flow === 'page') return <Header item={item} />;
      const skin = paint(item, look, photos);
      const Tag = parent.flow === 'page' ? (item.role === 'footer' ? 'footer' : 'section') : 'div';
      return (
        <Tag {...data} data-flow={flowOf(item, device)} className={`box ${skin.className} ${own.className}`} style={{ ...inside(item, place, parent, device), ...own.style, ...skin.style }}>
          <Kids item={item} />
        </Tag>
      );
    }
  }
}

function Kids({ item }: { item: Item }): ReactNode {
  const { device, editing } = useContext(ViewContext);
  const { place } = seen(item, device);
  const flow = flowOf(item, device);
  const shares = item.children.filter((child) => child.kind === 'box' && inFlow(child, device) && widthOf(child, flow, device) === 'share').length;
  const parent: Parent = { flow, gap: SPACE[place.gap], shares };
  if (editing && item.children.every((child) => child.content.off)) {
    return (
      <span className="empty" data-empty>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <span>Додати сюди</span>
      </span>
    );
  }
  return ordered(item, device).map((child) => <Part key={child.id} item={child} parent={parent} />);
}

const holds = (item: Item, id: string | null): boolean => item.id === id || item.children.some((child) => holds(child, id));

function Header({ item }: { item: Item }) {
  const { device, photos, editing } = useContext(ViewContext);
  const [opened, setOpened] = useState(false);
  const { place, look } = seen(item, device);
  const skin = paint(item, look, photos);
  const style: CSSProperties = { ...inside(item, place, { flow: 'page', gap: '', shares: 0 }, device), ...skin.style };
  const common = {
    'data-id': item.id,
    'data-kind': 'box',
    'data-flow': place.mode,
    className: `box header ${place.sticky ? 'sticky' : ''} ${skin.className}`,
  };

  if (device === 'desktop') {
    return <header {...common} style={style}><Kids item={item} /></header>;
  }

  const children = ordered(item, 'phone').filter((child) => !child.content.off);
  const shown = children.filter((child) => headerSpot(item, child) === 'show');
  const menu = children.filter((child) => headerSpot(item, child) === 'menu');
  const open = opened || menu.some((child) => holds(child, editing?.revealId ?? null));
  const row: Parent = { flow: 'row', gap: SPACE[place.gap], shares: 0 };
  return (
    <header {...common} style={{ ...style, display: 'flex', flexWrap: 'nowrap', alignItems: 'center' }}>
      {shown.map((child, index) => <Part key={child.id} item={child} parent={row} push={index === 1} />)}
      {menu.length > 0 && (
        <button type="button" data-burger className={`burger ${shown.length < 2 ? 'push' : ''}`} aria-expanded={open} aria-label={open ? 'Закрити меню' : 'Відкрити меню'} onClick={() => setOpened(!open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}</svg>
        </button>
      )}
      {open && menu.length > 0 && (
        <nav className="menu" onClick={(event) => (event.target as HTMLElement).closest('a') && setOpened(false)}>
          {menu.map((child) => <Part key={child.id} item={child} parent={{ flow: 'column', gap: '0px', shares: 0 }} />)}
        </nav>
      )}
    </header>
  );
}

export function Site({ page, device, photos = PHOTOS, editing }: { page: Page; device: Device; photos?: PhotoBook; editing?: Editing }) {
  return (
    <ViewContext value={{ device, photos, editing }}>
      <div className={`site ${editing ? 'site-editing' : 'site-live'}`} data-device={device} style={siteVars(page.site)}>
        {page.items.map((item) => <Part key={item.id} item={item} parent={{ flow: 'page', gap: '0px', shares: 0 }} />)}
      </div>
    </ViewContext>
  );
}
