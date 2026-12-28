// Сторінка — це секції, секція — стовпчики, у стовпчиках — елементи. Більше понять немає.
export interface Row { id: string; name: string; note: string; value: string }
export type Shape = 'wide' | 'square' | 'arch';
export type El = { id: string } & (
  | { kind: 'heading'; text: string; big: boolean }
  | { kind: 'text'; text: string }
  | { kind: 'photo'; src: string; shape: Shape }
  | { kind: 'button'; text: string; link: string; quiet: boolean }
  | { kind: 'list'; rows: Row[] }
  | { kind: 'quote'; text: string; author: string }
);
export type Kind = El['kind'];
export type Tone = 'plain' | 'tint' | 'accent';
export interface Section { id: string; tone: Tone; columns: El[][] }
export interface Page { theme: string; sections: Section[] }

export const id = () => crypto.randomUUID().slice(0, 8);

export const kinds: Record<Kind, { name: string; hint: string }> = {
  heading: { name: 'Заголовок', hint: 'Великий або звичайний' },
  text: { name: 'Текст', hint: 'Абзац про що завгодно' },
  photo: { name: 'Фото', hint: 'Широке, квадратне, арка' },
  button: { name: 'Кнопка', hint: 'Подзвонити, написати, перейти' },
  list: { name: 'Перелік', hint: 'Ціни, меню, години роботи' },
  quote: { name: 'Відгук', hint: 'Слова клієнта та ім’я' },
};

export const heading = (text = '', big = false): El => ({ id: id(), kind: 'heading', text, big });
export const text = (value = ''): El => ({ id: id(), kind: 'text', text: value });
export const photo = (src = '', shape: Shape = 'square'): El => ({ id: id(), kind: 'photo', src, shape });
export const button = (label = '', link = '', quiet = false): El => ({ id: id(), kind: 'button', text: label, link, quiet });
export const row = (name = '', value = '', note = ''): Row => ({ id: id(), name, note, value });
export const list = (...rows: Row[]): El => ({ id: id(), kind: 'list', rows: rows.length ? rows : [row(), row()] });
export const quote = (value = '', author = ''): El => ({ id: id(), kind: 'quote', text: value, author });
export const section = (tone: Tone, ...columns: El[][]): Section => ({ id: id(), tone, columns });

export function create(kind: Kind): El {
  switch (kind) {
    case 'heading': return heading();
    case 'text': return text();
    case 'photo': return photo();
    case 'button': return button();
    case 'list': return list();
    case 'quote': return quote();
  }
}

/** Готові секції зібрано з тих самих елементів, тому будь-яку можна доповнити чи розібрати. */
export const ready: ReadonlyArray<{ name: string; make: () => Section }> = [
  { name: 'Порожня', make: () => section('plain', []) },
  { name: 'Перший екран', make: () => section('tint', [heading('', true), text(), button()], [photo('', 'arch')]) },
  { name: 'Про мене', make: () => section('plain', [photo()], [heading('Про мене'), text()]) },
  { name: 'Послуги й ціни', make: () => section('plain', [heading('Послуги'), list(row(), row(), row())]) },
  { name: 'Роботи', make: () => section('plain', [photo()], [photo()], [photo()]) },
  { name: 'Відгуки', make: () => section('tint', [quote()], [quote()], [quote()]) },
  { name: 'Де й коли', make: () => section('plain', [heading('Де й коли'), text()], [list(row('Понеділок – п’ятниця', '10:00–19:00'), row('Субота', '11:00–16:00'), row('Неділя', 'вихідний'))]) },
  { name: 'Заклик', make: () => section('accent', [heading('Запишіться сьогодні'), button('Подзвонити')]) },
];

export function sectionName(item: Section) {
  const title = item.columns.flat().find(el => el.kind === 'heading' && el.text.trim());
  if (title?.kind === 'heading') return title.text.trim();
  const first = item.columns.flat()[0];
  return first ? kinds[first.kind].name : 'Порожня секція';
}

/* Дії. Кожна повертає нову сторінку, тому «Скасувати» працює для всіх однаково. */

export const mapSection = (page: Page, sectionId: string, change: (item: Section) => Section): Page =>
  ({ ...page, sections: page.sections.map(item => (item.id === sectionId ? change(item) : item)) });

export const setEl = (page: Page, next: El): Page =>
  ({ ...page, sections: page.sections.map(item => ({ ...item, columns: item.columns.map(column => column.map(el => (el.id === next.id ? next : el))) })) });

export const removeEl = (page: Page, elId: string): Page =>
  ({ ...page, sections: page.sections.map(item => ({ ...item, columns: item.columns.map(column => column.filter(el => el.id !== elId)) })) });

export function findEl(page: Page, elId: string) {
  for (const item of page.sections) {
    for (const [column, els] of item.columns.entries()) {
      const index = els.findIndex(el => el.id === elId);
      if (index >= 0) return { section: item, column, index, el: els[index]! };
    }
  }
}

export const copyEl = (el: El): El => el.kind === 'list'
  ? { ...el, id: id(), rows: el.rows.map(item => ({ ...item, id: id() })) }
  : { ...el, id: id() };
export const copySection = (item: Section): Section => ({ ...item, id: id(), columns: item.columns.map(column => column.map(copyEl)) });

/** Менше стовпчиків — зайві елементи переходять в останній, а не зникають. */
export function setColumns(item: Section, count: number): Section {
  const columns = Array.from({ length: count }, (_, i) => item.columns[i] ?? []);
  columns[count - 1] = [...columns[count - 1]!, ...item.columns.slice(count).flat()];
  return { ...item, columns };
}

/** Крок угору чи вниз. З краю стовпчика елемент переходить у сусідній. */
export function moveEl(page: Page, elId: string, step: -1 | 1): Page | null {
  const at = findEl(page, elId);
  if (!at) return null;
  const columns = at.section.columns.map(column => [...column]);
  const from = columns[at.column]!;
  const to = at.index + step;
  from.splice(at.index, 1);
  if (to >= 0 && to <= from.length) from.splice(to, 0, at.el);
  else {
    const next = columns[at.column + step];
    if (!next) return null;
    next.splice(step > 0 ? 0 : next.length, 0, at.el);
  }
  return mapSection(page, at.section.id, item => ({ ...item, columns }));
}

export function moveSection(page: Page, sectionId: string, step: -1 | 1): Page | null {
  const sections = [...page.sections];
  const from = sections.findIndex(item => item.id === sectionId);
  if (from < 0 || !sections[from + step]) return null;
  [sections[from], sections[from + step]] = [sections[from + step]!, sections[from]!];
  return { ...page, sections };
}
