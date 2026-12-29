import { zoneMenu, zoneOf, headerParts, ROOT, type BoxNode, type Look, type Page } from './model';
import { parentOf } from './ops';
import { fillVars, mix, palette, readable } from './theme';

export function menuFor(page: Page, nav: BoxNode) {
  const row = parentOf(page, nav.id);
  const header = row && headerParts(page, parentOf(page, row.id));
  return header?.nav === nav && header.enabled ? header : undefined;
}

/** Шукаємо найближче непрозоре тло, зокрема у вкладених групах. */
export function colorsAt(page: Page, box: BoxNode | undefined, device: 'desktop' | 'phone') {
  const colors = palette(page.theme);
  for (let at = box; at && at.id !== ROOT; at = parentOf(page, at.id)) {
    const menu = device === 'phone' && menuFor(page, at);
    const fill = (menu && menu.section.look.menuFill) || at.look.fill;
    if (fill) return fillVars(page.theme, fill);
    if (at.look.tone) return colors[at.look.tone];
  }
  return colors.page;
}

export function behind(page: Page, parent: BoxNode, id: string, device: 'desktop' | 'phone') {
  const menu = device === 'phone' && parent.look.menuFill && zoneMenu(page, parent);
  return menu && menu.enabled && menu.lanes.includes(zoneOf(parent, page.nodes[id]!))
    ? fillVars(page.theme, parent.look.menuFill!) : colorsAt(page, parent, device);
}

type Colors = ReturnType<typeof colorsAt>;

export function buttonPaint(look: Look, colors: Colors) {
  const link = look.button === 'link';
  const soft = look.button === 'soft';
  const outline = look.button === 'outline';
  const fill = look.fill ?? colors['--hot'];
  const opacity = look.opacity ?? (soft ? 14 : link || outline ? 0 : 100);
  const bg = mix(colors['--bg'], fill, opacity / 100);
  const usual = soft ? colors['--on-soft'] : opacity <= 50 ? colors['--link'] : colors['--on-hot'];
  return {
    fill, opacity, bg, ink: readable(look.ink ?? usual, bg),
    underline: look.underline ?? link,
    border: look.border ?? (outline || soft),
    edge: look.edgeColor ?? (soft ? mix(colors['--bg'], fill, .4) : colors['--link']),
  };
}

export function elementInk(look: Look, colors: Colors) {
  const base = look.color === 'muted' ? colors['--muted'] : look.color === 'accent' ? colors['--link'] : colors['--fg'];
  return readable(look.ink ?? (look.plate ? colors['--on-soft'] : base), look.plate ? look.fill ?? colors['--soft'] : colors['--bg']);
}
