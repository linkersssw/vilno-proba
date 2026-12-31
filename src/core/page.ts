export type PageElement =
  | { id: string; kind: 'photo'; src: string; alt: string }
  | { id: string; kind: 'heading'; text: string }
  | { id: string; kind: 'text'; text: string }
  | { id: string; kind: 'button'; text: string; look: ButtonLook };

export type ButtonLook = 'filled' | 'outlined';

/** Елементи однієї половини ряду стоять стовпчиком. Глибше вкладати не можна. */
export type Column = PageElement[];

/** Як ряд із двох колонок стоїть на телефоні: поруч або одне під одним. */
export type PhoneLayout = 'beside' | 'stacked';

/**
 * Одна колонка — елемент на всю ширину, дві — елементи поруч.
 * Телефон успадковує вигляд комп’ютера, тому `phone` є лише там, де він інший.
 */
export type Row = { columns: Column[]; phone?: 'stacked' };

/** Назву блока бачить лише той, хто збирає сайт. */
export type Block = { id: string; name: string; rows: Row[] };

export type Page = { blocks: Block[] };
