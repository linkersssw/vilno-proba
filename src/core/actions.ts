import type { Page, PageElement, Row } from './page.ts';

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

  return replaceRows(page, place, place.rowIndex, 1, place.row.columns.map((column) => ({ columns: [column] })));
}
