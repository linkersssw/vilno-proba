import type { PageElement } from '../core/page.ts';

export const kindNames: Record<PageElement['kind'], string> = {
  photo: 'Фото',
  heading: 'Заголовок',
  text: 'Текст',
  button: 'Кнопка',
};

export function textOf(element: PageElement) {
  return element.kind === 'photo' ? element.alt : element.text;
}

/** Кнопок на сторінці кілька, тож їх розрізняємо за написом, решту — за видом. */
export function shortName(element: PageElement) {
  return (element.kind === 'button' && element.text.trim()) || kindNames[element.kind];
}
