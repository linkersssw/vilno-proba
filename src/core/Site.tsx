// Показ сторінки. Той самий код малює і полотно редактора, і готовий сайт.

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { OVER_STEP, PHOTOS, SPACE, siteVars } from './looks.ts';
import { flowOf, headerSpot, isOver, ordered, seen, type Device, type Item, type Look, type Page, type Place } from './model.ts';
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
  editing?: Editing | undefined;
}

const ViewContext = createContext<View>({ device: 'desktop' });

interface Parent {
  flow: ReturnType<typeof flowOf> | 'page';
  gap: string;
}

const FRACTION: Record<string, string> = { '1/4': 'w-1-4', '1/3': 'w-1-3', '1/2': 'w-1-2', '2/3': 'w-2-3', '3/4': 'w-3-4', full: 'w-full' };
const FLEX: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' };
const INNER = { narrow: 720, normal: 1120, wide: 4000 };

/** Місце самого елемента серед сусідів. */
function spot(item: Item, place: Place, look: Look, parent: Parent, device: Device): { className: string; style: CSSProperties } {
  const style: CSSProperties = {};
  if (look.tilt) style.rotate = `${look.tilt * 6}deg`;
  let width = place.width;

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
    if (width === 'auto') return { className: 'hug', style };
    style.width = 'calc(100% * var(--f))';
    return { className: FRACTION[width]!, style };
  }

  if (parent.flow === 'page') return { className: '', style };

  if (parent.flow === 'grid') {
    style.gridColumn = `span ${place.span}`;
    style.gridRow = `span ${place.rows}`;
    return { className: 'cell', style };
  }

  if (place.before !== 'none') {
    const margin = place.before === 'edge' ? 'auto' : place.before === 'some' ? SPACE[2] : SPACE[4];
    if (parent.flow === 'column') style.marginTop = margin;
    else style.marginLeft = margin;
  }

  if (parent.flow === 'two') {
    style.width = `calc(50% - ${parent.gap} / 2 - 0.01px)`;
    return { className: '', style };
  }

  // На телефоні частки стають повною шириною, якщо людина не вказала інше саме для телефону.
  if (device === 'phone' && parent.flow === 'column' && width !== 'auto' && !item.phone.place?.width) width = 'full';
  if (width === 'auto') return { className: 'hug', style };
  style.width =
    parent.flow === 'row' ? `calc(100% * var(--f) - ${parent.gap} * (1 - var(--f)) - 0.01px)` : 'calc(100% * var(--f))';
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
  // Вирівнювання ряду не підходить стовпчику, у який він складається на телефоні.
  const folded = place.mode !== 'column' && flow === 'column';
  if (flow === 'column') {
    style.flexDirection = 'column';
    style.alignItems = folded ? 'flex-start' : FLEX[place.align];
    if (!folded) {
      style.justifyContent = FLEX[place.along];
      style.textAlign = place.align === 'center' ? 'center' : place.align === 'end' ? 'right' : 'left';
    }
  } else {
    style.flexWrap = 'wrap';
    style.alignItems = flow === 'two' ? 'stretch' : FLEX[place.align];
    style.justifyContent = FLEX[place.along];
  }
  return style;
}

function paint(item: Item, look: Look): { className: string; style: CSSProperties } {
  const style: CSSProperties = {};
  if (look.fill === 'photo') {
    const veil = look.shade === 'none' ? 0 : look.shade === 'some' ? 0.42 : 0.7;
    const shade = `color-mix(in srgb, var(--dark) ${veil * 100}%, transparent)`;
    style.backgroundImage = `linear-gradient(${shade}, ${shade}), url("${(PHOTOS[item.content.photo ?? 'window'] ?? PHOTOS.window!).url}")`;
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
    event.currentTarget.closest('.site')?.querySelector(`[data-id="${to}"]`)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  };
}

function Part({ item, parent, push }: { item: Item; parent: Parent; push?: boolean }) {
  const { device, editing } = useContext(ViewContext);
  const { place, look } = seen(item, device);
  const own = spot(item, place, look, parent, device);
  if (push) own.style.marginLeft = 'auto';
  if (device === 'phone' && parent.flow !== 'page' && place.onPhone === 'hide') return null;

  const data = { 'data-id': item.id, 'data-kind': item.kind, ...(isOver(item, device) ? { 'data-over': '' } : {}) };
  const link = !editing && item.content.to;

  switch (item.kind) {
    case 'text': {
      const Tag = TAG[look.text];
      const words = <Words item={item} multiline />;
      return (
        <Tag {...data} className={`text text-${look.text} color-${look.color} ${own.className}`} style={own.style}>
          {link ? <a href={`#${link}`} onClick={goTo(link)}>{words}</a> : words}
        </Tag>
      );
    }
    case 'button': {
      const className = `button button-${look.button} ${own.className}`;
      const words = <Words item={item} multiline={false} />;
      if (link) return <a {...data} className={className} style={own.style} href={`#${link}`} onClick={goTo(link)}>{words}</a>;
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
      const photo = PHOTOS[item.content.photo ?? ''] ?? PHOTOS.trio!;
      return (
        <img {...data} className={`photo ratio-${look.ratio} corners-${look.corners} shadow-${look.shadow} ${own.className}`} style={own.style} src={photo.url} alt={photo.name} draggable={false} />
      );
    }
    case 'line':
      return <hr {...data} className={`line ${own.className}`} style={own.style} />;
    case 'box': {
      if (item.role === 'header' && parent.flow === 'page') return <Header item={item} />;
      const skin = paint(item, look);
      const Tag = parent.flow === 'page' ? (item.role === 'footer' ? 'footer' : 'section') : 'div';
      const flow = flowOf(item, device);
      return (
        <Tag {...data} data-flow={flow} className={`box ${skin.className} ${own.className}`} style={{ ...inside(item, place, parent, device), ...own.style, ...skin.style }}>
          <Kids item={item} />
        </Tag>
      );
    }
  }
}

function Kids({ item }: { item: Item }): ReactNode {
  const { device, editing } = useContext(ViewContext);
  const { place } = seen(item, device);
  const parent: Parent = { flow: flowOf(item, device), gap: SPACE[place.gap] };
  if (!item.children.length && editing) return <span className="empty">Порожньо. Перетягни сюди елемент</span>;
  return ordered(item, device).map((child) => <Part key={child.id} item={child} parent={parent} />);
}

const holds = (item: Item, id: string | null): boolean => item.id === id || item.children.some((child) => holds(child, id));

function Header({ item }: { item: Item }) {
  const { device, editing } = useContext(ViewContext);
  const [opened, setOpened] = useState(false);
  const { place, look } = seen(item, device);
  const skin = paint(item, look);
  const style: CSSProperties = { ...inside(item, place, { flow: 'page', gap: '' }, device), ...skin.style };
  const common = {
    'data-id': item.id,
    'data-kind': 'box',
    'data-flow': place.mode,
    className: `box header ${place.sticky ? 'sticky' : ''} ${skin.className}`,
  };

  if (device === 'desktop') {
    return <header {...common} style={style}><Kids item={item} /></header>;
  }

  const children = ordered(item, 'phone');
  const shown = children.filter((child) => headerSpot(item, child) === 'show');
  const menu = children.filter((child) => headerSpot(item, child) === 'menu');
  const open = opened || menu.some((child) => holds(child, editing?.revealId ?? null));
  const row: Parent = { flow: 'row', gap: SPACE[place.gap] };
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
          {menu.map((child) => <Part key={child.id} item={child} parent={{ flow: 'column', gap: '0px' }} />)}
        </nav>
      )}
    </header>
  );
}

export function Site({ page, device, editing }: { page: Page; device: Device; editing?: Editing }) {
  return (
    <ViewContext value={{ device, editing }}>
      <div className={`site ${editing ? 'site-editing' : 'site-live'}`} data-device={device} style={siteVars(page.site)}>
        {page.items.map((item) => <Part key={item.id} item={item} parent={{ flow: 'page', gap: '0px' }} />)}
      </div>
    </ViewContext>
  );
}
