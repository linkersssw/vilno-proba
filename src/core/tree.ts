// Як знайти елемент у сторінці й замінити його. Стару сторінку ніщо тут не міняє.

import type { Item, Page } from './model.ts';

/** Шлях від блока до елемента включно. Порожній, якщо такого немає. */
export function pathTo(items: Item[], id: string | null): Item[] {
  if (!id) return [];
  for (const item of items) {
    if (item.id === id) return [item];
    const deeper = pathTo(item.children, id);
    if (deeper.length) return [item, ...deeper];
  }
  return [];
}

export function find(page: Page, id: string | null): Item | undefined {
  return pathTo(page.items, id).at(-1);
}

export function parentOf(page: Page, id: string): Item | undefined {
  return pathTo(page.items, id).at(-2);
}

/** Усе, що лежить у списку елементів, на будь-якій глибині. */
export const flat = (items: Item[]): Item[] => items.flatMap((item) => [item, ...flat(item.children)]);

export function mapItem(items: Item[], id: string, change: (item: Item) => Item): Item[] {
  let touched = false;
  const next = items.map((item) => {
    if (item.id === id) {
      touched = true;
      return change(item);
    }
    const children = mapItem(item.children, id, change);
    if (children === item.children) return item;
    touched = true;
    return { ...item, children };
  });
  return touched ? next : items;
}

/** Міняє рівно один елемент. Про однакові картки дбає `change` в actions.ts. */
export function replace(page: Page, id: string, how: (item: Item) => Item): Page {
  const items = mapItem(page.items, id, how);
  return items === page.items ? page : { ...page, items };
}
