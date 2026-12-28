import { box, button, image, line, text, type Look, type Tree } from './model';
import { sectionLook } from './ops';

/* Готові набори — лише швидкий початок. Усередині ті самі п’ять елементів, тож кожен можна розібрати й змінити. */

const section = (look: Look, ...children: Tree[]) => box({ ...sectionLook, ...look }, ...children);
const grid = (cols: number[], ...children: Tree[]) => box({ layout: 'grid', cols, gap: 3 }, ...children);
const card = (...children: Tree[]) => box({ layout: 'column', gap: 1, pad: 2, border: true }, ...children);
const pair = (left: string, right: string) => box({ layout: 'row', align: 'between', gap: 2 }, text('body', left), text('body', right));

export const sections: ReadonlyArray<{ name: string; make: () => Tree }> = [
  { name: 'Порожня', make: () => section({}) },
  { name: 'Меню', make: () => section({ pad: 1 }, box({ layout: 'row', align: 'between' }, text('subheading', 'Назва'), box({ layout: 'row', gap: 2 }, button('Про нас', '', { button: 'link' }), button('Контакти', '', { button: 'link' })))) },
  { name: 'Перший екран', make: () => section({ tone: 'tint', pad: 4 }, box({ layout: 'grid', cols: [1, 1], gap: 4, valign: 'center' }, box({ layout: 'column' }, text('title', 'Скажіть головне'), text('body', 'Одне-два речення: що це й для кого.'), button('Головна дія')), image('', { ratio: 'landscape' }))) },
  { name: 'Обкладинка', make: () => section({ tone: 'dark', height: 'screen', align: 'center' }, text('title', 'Скажіть головне'), text('body', 'Одне-два речення: що це й для кого.'), button('Головна дія')) },
  { name: 'Текст', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), text('body')) },
  { name: 'Фото й текст', make: () => section({}, box({ layout: 'grid', cols: [1, 1], gap: 4, valign: 'center' }, image('', { ratio: 'landscape' }), box({ layout: 'column' }, text('heading', 'Заголовок'), text('body')))) },
  { name: 'Картки', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' }, ...['Перше', 'Друге', 'Третє'].map(name => card(text('subheading', name), text('body'))))) },
  { name: 'Галерея', make: () => section({}, box({ layout: 'grid', cols: [1, 1, 1], gap: 1 }, ...Array.from({ length: 6 }, () => image('', { ratio: 'square' })))) },
  { name: 'Рядки', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), box({ layout: 'column', gap: 1 }, pair('Перше', 'значення'), line(), pair('Друге', 'значення'), line(), pair('Третє', 'значення'))) },
  { name: 'Заклик', make: () => section({ tone: 'accent', align: 'center' }, text('heading', 'Що зробити далі?'), button('Головна дія')) },
  { name: 'Підвал', make: () => section({ tone: 'dark', pad: 2 }, grid([1, 1], text('subheading', 'Назва'), text('small', 'Адреса, телефон, пошта'))) },
];
