export type PageElement =
  | { id: string; kind: 'photo'; src: string; alt: string }
  | { id: string; kind: 'heading'; text: string }
  | { id: string; kind: 'text'; text: string }
  | { id: string; kind: 'button'; text: string; look: 'filled' | 'outlined' };

/** Елементи однієї половини ряду стоять стовпчиком. Глибше вкладати не можна. */
export type Column = PageElement[];

/** Одна колонка — елемент на всю ширину, дві — елементи поруч. */
export type Row = { columns: Column[] };

export type Block = { id: string; rows: Row[] };

export type Page = { blocks: Block[] };
