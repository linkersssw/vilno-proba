import type { Page } from './page.ts';

/** Історія сторінки: стоси «назад» і «вперед». Сторінки зберігаються як є — дії старих не міняють. */
export type History = { undo: Page[]; redo: Page[] };

export const emptyHistory: History = { undo: [], redo: [] };

export function canUndo(history: History): boolean {
  return history.undo.length > 0;
}

export function canRedo(history: History): boolean {
  return history.redo.length > 0;
}

/** Дія змінила сторінку — стара лягає в історію, а шлях «вперед» обривається. */
export function record(history: History, before: Page, after: Page): History {
  return before === after ? history : { undo: [...history.undo, before], redo: [] };
}

/** Крок назад. `null` — відміняти нема чого. */
export function undo(history: History, page: Page): { history: History; page: Page } | null {
  const previous = history.undo.at(-1);
  if (!previous) return null;
  return {
    history: { undo: history.undo.slice(0, -1), redo: [...history.redo, page] },
    page: previous,
  };
}

/** Крок уперед. `null` — повертати нема чого. */
export function redo(history: History, page: Page): { history: History; page: Page } | null {
  const next = history.redo.at(-1);
  if (!next) return null;
  return {
    history: { undo: [...history.undo, page], redo: history.redo.slice(0, -1) },
    page: next,
  };
}
