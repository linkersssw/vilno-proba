import type { ButtonLook, Page, PageElement, PhoneLayout, Row } from './page.ts';

type Place = { blockIndex: number; rowIndex: number; columnIndex: number; rows: Row[]; row: Row };

function findPlace(page: Page, elementId: string): Place | null {
  for (const [blockIndex, { rows }] of page.blocks.entries()) {
    for (const [rowIndex, row] of rows.entries()) {
      const columnIndex = row.columns.findIndex((column) => column.some((element) => element.id === elementId));
      if (columnIndex >= 0) return { blockIndex, rowIndex, columnIndex, rows, row };
    }
  }
  return null;
}

// Нижній сусід перший: сторінку читають згори вниз, тож «поруч» природно означає «з наступним».
function findNeighborRowIndex({ rows, row, rowIndex }: Place): number | null {
  if (row.columns.length > 1) return null;
  return [rowIndex + 1, rowIndex - 1].find((index) => rows[index]?.columns.length === 1) ?? null;
}

function replaceRows(page: Page, { blockIndex, rows }: Place, start: number, count: number, newRows: Row[]): Page {
  return {
    ...page,
    blocks: page.blocks.map((block, index) =>
      index === blockIndex ? { ...block, rows: rows.toSpliced(start, count, ...newRows) } : block,
    ),
  };
}

/** Елемент, з яким `placeBeside` поставить цей у ряд. `null` — вільного сусіда немає. */
export function findNeighbor(page: Page, elementId: string): PageElement | null {
  const place = findPlace(page, elementId);
  const rowIndex = place && findNeighborRowIndex(place);
  return rowIndex === null ? null : (place?.rows[rowIndex]?.columns[0]?.[0] ?? null);
}

/** Елемент, який уже стоїть у ряду поруч із цим. */
export function findPartner(page: Page, elementId: string): PageElement | null {
  const place = findPlace(page, elementId);
  return place?.row.columns.find((_, index) => index !== place.columnIndex)?.[0] ?? null;
}

function singleElementBelow({ rows, row, rowIndex }: Place): PageElement | null {
  const below = rows[rowIndex + 1]?.columns;
  if (row.columns.length !== 2 || below?.length !== 1 || below[0]?.length !== 1) return null;
  return below[0][0] ?? null;
}

/** Підсвічуємо лише той елемент, який можна додати, не розриваючи сусідній ряд. */
export function findBelow(page: Page, elementId: string): PageElement | null {
  const place = findPlace(page, elementId);
  return place && singleElementBelow(place);
}

export function appendBelow(page: Page, elementId: string): Page {
  const place = findPlace(page, elementId);
  const below = place && singleElementBelow(place);
  if (!place || !below) return page;

  const columns = place.row.columns.map((column, index) =>
    index === place.columnIndex ? [...column, below] : column,
  );
  return replaceRows(page, place, place.rowIndex, 2, [{ ...place.row, columns }]);
}

export function placeBeside(page: Page, elementId: string): Page {
  const place = findPlace(page, elementId);
  const neighborIndex = place && findNeighborRowIndex(place);
  if (!place || neighborIndex === null) return page;

  const start = Math.min(place.rowIndex, neighborIndex);
  const columns = place.rows.slice(start, start + 2).flatMap((row) => row.columns);
  return replaceRows(page, place, start, 2, [{ columns }]);
}

export function placeApart(page: Page, elementId: string): Page {
  const place = findPlace(page, elementId);
  if (!place || place.row.columns.length === 1) return page;

  // Кожен елемент знову займає свій ряд, щоб можна було скласти іншу пару.
  const rows = place.row.columns.flat().map((element) => ({ columns: [[element]] }));
  return replaceRows(page, place, place.rowIndex, 1, rows);
}

/** Як ряд цього елемента стоїть на телефоні. `null` — елемент у ряду сам, вибирати нічого. */
export function findPhoneLayout(page: Page, elementId: string): PhoneLayout | null {
  const row = findPlace(page, elementId)?.row;
  return row && row.columns.length > 1 ? (row.phone ?? 'beside') : null;
}

export function setPhoneLayout(page: Page, elementId: string, layout: PhoneLayout): Page {
  const place = findPlace(page, elementId);
  const current = findPhoneLayout(page, elementId);
  if (!place || current === null || current === layout) return page;

  const { columns } = place.row;
  return replaceRows(page, place, place.rowIndex, 1, [layout === 'stacked' ? { columns, phone: layout } : { columns }]);
}

export function findElement(page: Page, elementId: string): PageElement | null {
  const place = findPlace(page, elementId);
  return place?.row.columns[place.columnIndex]?.find((element) => element.id === elementId) ?? null;
}

function replaceElement(page: Page, next: PageElement): Page {
  const place = findPlace(page, next.id);
  if (!place) return page;

  const columns = place.row.columns.map((column) => column.map((element) => (element.id === next.id ? next : element)));
  return replaceRows(page, place, place.rowIndex, 1, [{ ...place.row, columns }]);
}

/** Напис елемента. Для фото це опис, який читають уголос незрячим і показують, коли фото не завантажилось. */
export function setText(page: Page, elementId: string, text: string): Page {
  const element = findElement(page, elementId);
  if (!element) return page;
  if (element.kind === 'photo') return element.alt === text ? page : replaceElement(page, { ...element, alt: text });
  return element.text === text ? page : replaceElement(page, { ...element, text });
}

export function setButtonLook(page: Page, elementId: string, look: ButtonLook): Page {
  const element = findElement(page, elementId);
  return element?.kind !== 'button' || element.look === look ? page : replaceElement(page, { ...element, look });
}
