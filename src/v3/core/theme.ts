import type { FontKey, Theme, Tone } from './model';

export const fonts: Record<FontKey, { name: string; css: string }> = {
  fixel: { name: 'Fixel', css: '"Fixel Text", system-ui, sans-serif' },
  system: { name: 'Простий', css: '"Segoe UI", system-ui, Arial, sans-serif' },
  georgia: { name: 'Georgia', css: 'Georgia, "Times New Roman", serif' },
  palatino: { name: 'Palatino', css: '"Palatino Linotype", Palatino, Georgia, serif' },
  mono: { name: 'Друкарський', css: 'Consolas, "Courier New", monospace' },
};

const theme = (bg: string, tint: string, ink: string, accent: string, heading: FontKey, body: FontKey, bold: boolean, round: Theme['round']): Theme =>
  ({ bg, tint, ink, accent, heading, body, bold, round, space: 1, size: 1 });

/** Кольори ті самі, що в темах Vilno. Тема — лише стартові значення: кожне можна змінити. */
export const themes: Record<string, Theme> = {
  Шавлія: theme('#f9f8f2', '#e6ebdf', '#273d30', '#425c45', 'georgia', 'system', false, 2),
  Льон: theme('#fffdfb', '#f1e7e3', '#2b2522', '#5b2e3a', 'palatino', 'system', false, 3),
  Графіт: theme('#17191c', '#24272b', '#f3f1ec', '#e9dfc8', 'fixel', 'fixel', true, 0),
  Смерека: theme('#ffffff', '#e6efeb', '#16211f', '#1c4a45', 'fixel', 'fixel', true, 1),
  Барвінок: theme('#ffffff', '#e8ecfb', '#1b1f3b', '#3f4fc4', 'system', 'system', true, 2),
  Обліпиха: theme('#ffffff', '#ffe8d2', '#2c1b10', '#b8400a', 'fixel', 'fixel', true, 3),
  Афіша: theme('#ffffff', '#efefef', '#000000', '#000000', 'fixel', 'system', true, 0),
  Вишня: theme('#6e0f2c', '#821a3a', '#fff3ec', '#ffd0bf', 'georgia', 'system', false, 3),
};

const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const light = (hex: string) => {
  const [r, g, b] = rgb(hex).map(part => { const v = part / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r! + .7152 * g! + .0722 * b!;
};
export function contrast(a: string, b: string) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high! + .05) / (low! + .05);
}
export const mix = (a: string, b: string, share: number) => {
  const [from, to] = [rgb(a), rgb(b)];
  return '#' + from.map((part, i) => Math.round(part + (to[i]! - part) * share).toString(16).padStart(2, '0')).join('');
};
const best = (on: string, ...options: string[]) => options.reduce((a, b) => (contrast(b, on) > contrast(a, on) ? b : a));

/** Людина бере який завгодно колір, а читатися текст має завжди: за потреби зсуваємо його до чорного чи білого. */
export function readable(color: string, on: string, need = 4.5) {
  const goal = best(on, '#000000', '#ffffff');
  for (let share = 0; share < 1; share += .1) {
    const next = mix(color, goal, share);
    if (contrast(next, on) >= need) return next;
  }
  return goal;
}

function tone(bg: string, ink: string, accent: string) {
  const fg = readable(ink, bg);
  const hot = readable(accent, bg, 3);
  const soft = mix(bg, hot, .14);
  return { '--bg': bg, '--fg': fg, '--muted': readable(mix(fg, bg, .25), bg), '--line': mix(fg, bg, .78), '--hot': hot, '--on-hot': readable(best(hot, bg, ink, '#ffffff'), hot), '--link': readable(accent, bg), '--soft': soft, '--on-soft': readable(accent, soft), '--soft-line': mix(bg, hot, .4) };
}

/** Власне тло. Текст і кнопки на ньому беруть із теми той колір, який там видно. */
export function fillVars(t: Theme, fill: string) {
  const ink = best(fill, t.ink, t.bg);
  return tone(fill, ink, contrast(t.accent, fill) >= 3 ? t.accent : ink);
}

const palettes = new WeakMap<Theme, Record<Tone, ReturnType<typeof tone>>>();
/** І панель, і готовий сайт мають бачити той самий колір під написом. */
export function palette(t: Theme) {
  const known = palettes.get(t);
  if (known) return known;
  const onAccent = best(t.accent, t.bg, t.ink, '#ffffff');
  const colors = {
    page: tone(t.bg, t.ink, t.accent), tint: tone(t.tint, t.ink, t.accent),
    accent: tone(t.accent, onAccent, onAccent), dark: tone(t.ink, t.bg, t.bg),
  };
  palettes.set(t, colors);
  return colors;
}

export function themeCss(t: Theme): string {
  const css = (name: Tone) => Object.entries(palette(t)[name]).map(([key, value]) => `${key}:${value};`).join('');
  return `.site{${css('page')}`
    + `--heading:${t.heading === 'fixel' ? '"Fixel Display", ' : ''}${fonts[t.heading].css};--body:${fonts[t.body].css};--weight:${t.bold ? 700 : 400};`
    + `--round:${[0, 6, 14, 28][t.round]}px;--pill:${[0, 6, 14, 999][t.round]}px;--space:${[.75, 1, 1.3][t.space]};--size:${[.92, 1, 1.12][t.size]}}\n`
    + `[data-tone=page]{${css('page')}}\n[data-tone=tint]{${css('tint')}}\n`
    + `[data-tone=accent]{${css('accent')}}\n[data-tone=dark]{${css('dark')}}\n`;
}
