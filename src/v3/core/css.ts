import { lookOn, ROOT, type Align, type BoxNode, type Node, type Page } from './model';
import { layoutOf, parentOf } from './ops';
import { fillVars, themeCss } from './theme';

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
const flexEnd = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', stretch: 'stretch' };

const space = (px: number) => (px ? `calc(${px}px * var(--space))` : '0px');

/** Вирівнювання групи діє й на те, що вкладено глибше, поки там не вибрали свого. */
export function alignOf(page: Page, node: Node, device: Device): Exclude<Align, 'between'> {
  for (let at: Node | undefined = node; at; at = parentOf(page, at.id)) {
    const align = lookOn(at, device).align;
    if (align && align !== 'between') return align;
  }
  return 'start';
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

  if (inRow) css.flex = look.size ? `0 1 calc(${look.size}% - 20px)` : stretchy ? '1 1 160px' : '0 1 auto';
  else if (!top) {
    css.width = node.kind === 'button' ? 'auto' : '100%';
    if (look.size) css['max-width'] = `${look.size}%`;
    if (node.kind === 'button' || look.align) css[inGrid ? 'justify-self' : 'align-self'] = align;
  }

  switch (node.kind) {
    case 'box': {
      if (look.fill) Object.assign(css, fillVars(page.theme, look.fill));
      const layout = look.layout ?? 'column';
      css.display = layout === 'grid' ? 'grid' : 'flex';
      css.gap = space(gaps[look.gap ?? 2]!);
      if (layout === 'grid') {
        css['grid-template-columns'] = (look.cols ?? [1]).map(col => `minmax(0, ${col}fr)`).join(' ');
        css['align-items'] = look.valign ?? 'start';
        css['justify-items'] = align;
        // Заповнити висоту мають групи, а не фото: інакше фото втратило б свою форму.
        if (look.height) css['align-content'] = look.valign ?? 'center';
      } else if (layout === 'row') {
        css['flex-flow'] = 'row wrap';
        css['align-items'] = flexEnd[look.valign ?? 'center'];
        css['justify-content'] = flexEnd[look.align ?? align];
      } else {
        css['flex-direction'] = 'column';
        css['align-items'] = flexEnd[align];
        css['justify-content'] = flexEnd[look.valign ?? (look.height ? 'center' : 'start')];
      }
      const pad = look.pad ?? (top ? 3 : 0);
      if (top) {
        const width = widths[look.width ?? 'normal'];
        const side = look.width === 'full' ? '0px' : device === 'phone' ? '20px' : '40px';
        css.padding = `${space(sectionPads[pad]! * (device === 'phone' ? .7 : 1))} ${width ? `max(${side}, calc((100% - ${width}px) / 2))` : side}`;
      } else {
        css.padding = space(boxPads[pad]! * (device === 'phone' ? .8 : 1));
        if (look.round) css['border-radius'] = look.round === 'none' ? '0' : '999px';
        else if (look.tone || look.fill || look.border || node.photo) css['border-radius'] = 'var(--round)';
        if (node.photo) css.overflow = 'hidden';
      }
      if (look.border) css.border = '1px solid var(--line)';
      if (look.height) css['min-height'] = look.height === 'screen' ? '100vh' : '55vh';
      break;
    }
    case 'text': {
      const step = look.textSize ?? roleSize[node.role];
      css['font-size'] = `calc(${textSizes[device][step]}px * var(--size))`;
      css['line-height'] = [1.5, 1.6, 1.5, 1.3, 1.18, 1.1, 1.04][step];
      if (!inRow && !look.size && (node.role === 'body' || node.role === 'small')) css['max-width'] = '66ch';
      if (look.color) css.color = look.color === 'muted' ? 'var(--muted)' : 'var(--link)';
      break;
    }
    case 'image': {
      if (look.ratio) css['aspect-ratio'] = ratios[look.ratio];
      if (node.slides?.length && look.round === 'full') css['--play-inset'] = '17%';
      css['border-radius'] = look.round === 'none' ? '0' : look.round === 'full' ? '50%' : 'var(--round)';
      break;
    }
  }
  if (look.hidden) css.display = 'none';
  return css;
}

const write = (css: Css) => Object.entries(css).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}:${value}`).join(';');

/** Уся розкладка — звичайний CSS. Редактор і готовий сайт беруть той самий, тому виглядають однаково. */
export function pageCss(page: Page): string {
  const nodes = Object.values(page.nodes).filter(node => node.id !== ROOT && parentOf(page, node.id));
  const all = (device: Device) => nodes.map(node => `#${node.id}{${write(nodeCss(page, node, device))}}`).join('\n');
  return `${themeCss(page.theme)}@media (min-width:${PHONE_MAX + 1}px){\n${all('desktop')}\n}\n@media (max-width:${PHONE_MAX}px){\n${all('phone')}\n}\n`;
}

export const isGrid = (node: Node | undefined): node is BoxNode => node?.kind === 'box' && layoutOf(node) === 'grid';
