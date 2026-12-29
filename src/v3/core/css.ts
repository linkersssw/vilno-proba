import { headerParts, lookOn, ROOT, iconOf, smallWidth, type Align, type BoxNode, type Look, type Node, type Page } from './model';
import { layoutOf, parentOf } from './ops';
import { buttonPaint, colorsAt, elementInk, menuFor } from './appearance';
import { fillVars, fonts, readable, themeCss } from './theme';

type Device = 'desktop' | 'phone';
type Css = Record<string, string | number | undefined>;

export const PHONE_MAX = 640;
const gaps = [0, 8, 20, 40, 72];
const sectionPads = [0, 20, 40, 72, 120];
const boxPads = [0, 12, 24, 36, 56];
const widths = { narrow: 680, normal: 1080, wide: 1360, full: 0 };
const ratios = { square: '1', wide: '16 / 9', landscape: '4 / 3', portrait: '3 / 4' };
const textSizes = { desktop: [14, 17, 21, 27, 38, 58, 84], phone: [14, 17, 20, 24, 30, 38, 48] };
export const roleSize = { title: 5, heading: 4, subheading: 3, body: 1, small: 0 } as const;
const corners = { none: '0', s: '6px', m: '14px', l: '28px', full: '999px' };
const flexEnd = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', stretch: 'stretch', baseline: 'baseline' };

const space = (px: number) => (px ? `calc(${px}px * var(--space))` : '0px');

/** Вирівнювання групи діє й на те, що вкладено глибше, поки там не вибрали свого. */
export function alignOf(page: Page, node: Node, device: Device): Exclude<Align, 'between'> {
  for (let at: Node | undefined = node; at; at = parentOf(page, at.id)) {
    const align = lookOn(at, device).align;
    if (align && align !== 'between') return align;
  }
  return 'start';
}

const outline = ({ border, stroke, edgeColor }: Look) => {
  const color = edgeColor ?? `var(${stroke === 'accent' ? '--hot' : stroke === 'ink' ? '--fg' : '--line'})`;
  return border ? `${border === 'thick' ? 2 : 1}px solid ${color}` : undefined;
};

const shown = (page: Page, box: BoxNode, device: Device) => {
  const children = box.children.filter(id => page.nodes[id] && !lookOn(page.nodes[id], device).hidden);
  return lookOn(box, device).reverse ? children.reverse() : children;
};
/** Стовпчики, де стоять лише маленькі фото. Такий стовпчик завширшки з фото, решту місця бере текст поруч. */
export function smallCols(page: Page, box: BoxNode, device: Device): boolean[] {
  const cols = lookOn(box, device).cols ?? [1];
  const children = shown(page, box, device);
  return cols.map((_, col) => {
    const inside = children.filter((_, i) => i % cols.length === col);
    return cols.length > 1 && inside.length > 0 && inside.every(id => smallWidth(page.nodes[id], device));
  });
}

/** Закріплена секція може бути лише одна, інакше вони лягли б одна на одну. Секція на пів екрана закрила б сторінку. */
export function stuckId(page: Page, device: Device): string | undefined {
  return (page.nodes[ROOT] as BoxNode).children.find(id => {
    const node = page.nodes[id];
    const look = node && lookOn(node, device);
    return look?.stick && !look.hidden && !look.height;
  });
}

function nodeCss(page: Page, node: Node, device: Device): Css {
  const look = lookOn(node, device);
  const parent = parentOf(page, node.id)!;
  const outer = lookOn(parent, device);
  const top = parent.id === ROOT;
  const inRow = !top && (outer.layout ?? 'column') === 'row';
  const inGrid = !top && outer.layout === 'grid';
  const stretchy = node.kind === 'image' || node.kind === 'line';
  const align = alignOf(page, node, device);
  const css: Css = {};

  if (outer.reverse) css.order = -parent.children.indexOf(node.id);
  if (look.align && look.align !== 'between') css['text-align'] = look.align;

  const small = smallWidth(node, device);
  const share = typeof look.size === 'number' ? look.size : undefined;
  if (small) Object.assign(css, { width: `${small}px`, 'max-width': '100%' });
  if (inRow) css.flex = small ? '0 0 auto' : share ? `0 1 calc(${share}% - 20px)` : look.size === 'full' || (stretchy && look.size !== 'fit') ? '1 1 160px' : '0 1 auto';
  else if (!top) {
    const hug = look.size === 'fit' ? !stretchy : node.kind === 'button' && !look.size;
    if (!small) css.width = !hug ? '100%' : node.kind === 'button' ? 'auto' : 'fit-content';
    if (share) css['max-width'] = `${share}%`;
    else if (hug) css['max-width'] = '100%';
    if (node.kind === 'button' || look.align) css[inGrid ? 'justify-self' : 'align-self'] = align;
  }
  if (!top) {
    if (look.above) css['margin-top'] = space(gaps[look.above]!);
    if (look.below) css['margin-bottom'] = space(gaps[look.below]!);
  }

  if (look.shadow) css['box-shadow'] = '0 4px 14px #0002';
  if (look.font && (node.kind === 'text' || node.kind === 'button')) css['font-family'] = fonts[look.font].css;

  switch (node.kind) {
    case 'box': {
      if (look.fill) Object.assign(css, fillVars(page.theme, look.fill));
      const layout = look.layout ?? 'column';
      css.display = layout === 'grid' ? 'grid' : 'flex';
      css.gap = space(gaps[look.gap ?? 2]!);
      if (layout === 'grid') {
        const narrow = smallCols(page, node, device);
        css['grid-template-columns'] = (look.cols ?? [1]).map((col, i) => (narrow[i] ? 'minmax(0, max-content)' : `minmax(0, ${col}fr)`)).join(' ');
        if (narrow.every(Boolean)) css['justify-content'] = align;
        css['align-items'] = look.valign ?? 'start';
        css['justify-items'] = align;
        // Заповнити висоту мають групи, а не фото: інакше фото втратило б свою форму.
        if (look.height) css['align-content'] = look.valign ?? 'center';
      } else if (layout === 'row') {
        css['flex-flow'] = look.keep ? 'row nowrap' : 'row wrap';
        css['align-items'] = flexEnd[look.valign ?? 'center'];
        css['justify-content'] = flexEnd[look.align ?? align];
      } else {
        css['flex-direction'] = 'column';
        css['align-items'] = flexEnd[align];
        css['justify-content'] = flexEnd[look.valign === 'baseline' ? 'start' : look.valign ?? (look.height ? 'center' : 'start')];
      }
      const pad = look.pad ?? (top ? 3 : 0);
      const [up, down, side] = [look.padTop ?? pad, look.padBottom ?? pad, look.padSide ?? pad];
      if (top) {
        const width = widths[look.width ?? 'normal'];
        const edge = look.width === 'full' ? '0px' : device === 'phone' ? '20px' : '40px';
        const tall = (step: number) => space(sectionPads[step]! * (device === 'phone' ? .7 : 1));
        css.padding = `${tall(up)} ${width ? `max(${edge}, calc((100% - ${width}px) / 2))` : edge} ${tall(down)}`;
        if (look.divider) css['border-bottom'] = `1px solid ${look.edgeColor ?? 'var(--line)'}`;
        // Без власного тла крізь шапку просвічував би текст, що проїжджає під нею. Зависока шапка гортається сама й не закриває сторінку.
        if (stuckId(page, device) === node.id) Object.assign(css, { position: 'sticky', top: 0, 'z-index': 5, 'background-color': 'var(--bg)', 'max-height': '60vh', overflow: 'hidden auto' });
      } else {
        css.padding = [up, side, down].map(step => space(boxPads[step]! * (device === 'phone' ? .8 : 1))).join(' ');
        const edged = look.tone || look.fill || look.border || node.photo;
        if (look.round) css['border-radius'] = corners[look.round];
        else if (edged) css['border-radius'] = 'var(--round)';
        // Фото впритул до краю картки має зрізатися її кутами.
        if (node.photo || (edged && !side && node.children.some(id => page.nodes[id]?.kind === 'image'))) css.overflow = 'hidden';
      }
      if (look.border) css.border = outline(look);
      if (look.height) css['min-height'] = look.height === 'screen' ? '100vh' : '55vh';
      if (device === 'phone') {
        const header = headerParts(page, parent);
        if (header?.enabled && header.row === node) {
          const colors = colorsAt(page, node, device);
          Object.assign(css, { display: 'grid', 'grid-template-columns': 'minmax(0, 1fr) auto', gap: '8px', 'align-items': 'center',
            '--menu-ink': readable(parent.look.menuInk ?? colors['--fg'], colors['--bg']) });
        }
        const menu = menuFor(page, node);
        if (menu) {
          const fill = menu.section.look.menuFill;
          if (fill) Object.assign(css, fillVars(page.theme, fill));
          Object.assign(css, { 'grid-column': '1 / -1', 'grid-row': 2, display: 'flex', 'flex-flow': 'column nowrap',
            'align-items': 'stretch', gap: '4px', 'background-color': 'var(--bg)', padding: '6px 12px', 'border-radius': 'var(--round)' });
        }
      }
      break;
    }
    case 'text': {
      const step = look.textSize ?? roleSize[node.role];
      css['font-size'] = `calc(${textSizes[device][step]}px * var(--size))`;
      css['line-height'] = [1.5, 1.6, 1.5, 1.3, 1.18, 1.1, 1.04][step];
      if (!inRow && !look.size && (node.role === 'body' || node.role === 'small')) css['max-width'] = '66ch';
      if (look.ink || look.color) css.color = elementInk(look, colorsAt(page, parent, device));
      // Галочки мають стояти рівним стовпчиком, тому посередині стоїть увесь перелік, а не кожен рядок.
      if (node.list === 'check' && align !== 'start') {
        css['text-align'] = 'left';
        if (!inRow) Object.assign(css, { width: 'fit-content', [inGrid ? 'justify-self' : 'align-self']: align });
      }
      break;
    }
    case 'image': {
      const icon = iconOf(node);
      // Коло буває лише з квадрата: з іншої форми вийшов би розтягнутий овал.
      const circle = look.round === 'full';
      if (icon || circle) css['aspect-ratio'] = ratios.square;
      else if (look.ratio) css['aspect-ratio'] = ratios[look.ratio];
      if (node.slides?.length && circle) css['--play-inset'] = '17%';
      // Кути теми розраховані на великі фото, маленьке вони зробили б кружальцем.
      css['border-radius'] = circle ? '50%' : look.round ? corners[look.round] : small ? 'min(var(--round), 25%)' : 'var(--round)';
      if (look.border) css.border = outline(look);
      if (icon) {
        if (look.plate && look.fill) css.background = look.fill;
        css.color = elementInk(look, colorsAt(page, parent, device));
      }
      break;
    }
    case 'button': {
      const paint = buttonPaint(look, colorsAt(page, parent, device));
      css.background = paint.opacity ? `color-mix(in srgb, ${paint.fill} ${paint.opacity}%, transparent)` : 'transparent';
      css.color = paint.ink;
      css.border = `${paint.border === 'thick' ? 2 : 1}px solid ${paint.border ? paint.edge : 'transparent'}`;
      css['text-decoration'] = paint.underline ? `underline ${look.underlineColor ?? 'currentColor'}` : 'none';
      if (look.round) css['border-radius'] = corners[look.round];
      if (look.textSize !== undefined) css['font-size'] = `calc(${textSizes[device][look.textSize]}px * var(--size))`;
      if (look.pad !== undefined) css.padding = ['0', '6px 12px', '11px 24px', '16px 32px', '22px 44px'][look.pad];
      break;
    }
    case 'line':
      if (look.ink) css.background = look.ink;
      if (look.border === 'thick') css.height = '2px';
      break;
  }
  if (look.hidden) css.display = 'none';
  return css;
}

const write = (css: Css) => Object.entries(css).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}:${value}`).join(';');

/** Уся розкладка — звичайний CSS. Редактор і готовий сайт беруть той самий, тому виглядають однаково. */
export function pageCss(page: Page): string {
  const nodes = Object.values(page.nodes).filter(node => node.id !== ROOT && parentOf(page, node.id));
  const all = (device: Device) => nodes.map(node => `#${node.id}{${write(nodeCss(page, node, device))}}`).join('\n');
  // Перехід «до секції» зупиняється нижче закріпленої шапки, а не під нею.
  const stop = (device: Device) => {
    const id = stuckId(page, device);
    if (!id) return '';
    const { pad = 3, padTop = pad, padBottom = pad } = lookOn(page.nodes[id]!, device);
    const pads = (sectionPads[padTop]! + sectionPads[padBottom]!) * (device === 'phone' ? .7 : 1) * [.75, 1, 1.3][page.theme.space]!;
    return `html{scroll-padding-top:min(${Math.round(pads + 46)}px, 60vh)}\n`;
  };
  return `${themeCss(page.theme)}@media (min-width:${PHONE_MAX + 1}px){\n${stop('desktop')}${all('desktop')}\n}\n@media (max-width:${PHONE_MAX}px){\n${stop('phone')}${all('phone')}\n}\n`;
}

export const isGrid = (node: Node | undefined): node is BoxNode => node?.kind === 'box' && layoutOf(node) === 'grid';
