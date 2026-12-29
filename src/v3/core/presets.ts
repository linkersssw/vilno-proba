import { box, button, image, line, text, type Look, type Tree } from './model';
import { sectionLook } from './ops';

/* Готові набори — лише швидкий початок. Усередині ті самі п’ять елементів, тож кожен можна розібрати й змінити. */

const section = (look: Look, ...children: Tree[]) => box({ ...sectionLook, ...look }, ...children);
const grid = (cols: number[], ...children: Tree[]) => box({ layout: 'grid', cols, gap: 3 }, ...children);
const card = (...children: Tree[]) => box({ layout: 'column', gap: 1, pad: 2, border: true }, ...children);
const pair = (left: string, right: string) => box({ layout: 'row', align: 'between', gap: 2 }, text('body', left), text('body', right));

const benefit = (icon: string, title: string) => box({ layout: 'column', gap: 1, pad: 2, border: true }, image(`icon:${icon}`, { plate: true, color: 'accent', below: 1 }), text('subheading', title), text('body', '', { color: 'muted' }));
const work = (name: string) => box({ layout: 'column', gap: 0, pad: 0, border: true }, image('', { ratio: 'landscape', round: 'none' }), box({ layout: 'column', gap: 1, pad: 2 }, text('small', 'Рік, напрям', { color: 'muted' }), text('subheading', name), text('body')));
const plan = (name: string, price: string, main: boolean) => box({ layout: 'column', gap: 2, pad: 2, border: main ? 'thick' : true, ...(main ? { stroke: 'accent' } : {}) },
  box({ layout: 'column', gap: 0 }, text('body', name, { color: main ? 'accent' : 'muted' }), text('title', price, { textSize: 4 })),
  checks('Що входить', 'Що ще входить', 'І ще одне'), button(`Обрати «${name}»`, '', { button: main ? undefined : 'soft', size: 'full' }));
const checks = (...lines: string[]): Tree => ({ node: { kind: 'text', role: 'body', list: 'check', look: {}, runs: [{ text: lines.join('\n') }] }, children: [] });
const fact = (value: string, label: string) => box({ layout: 'column', gap: 0 }, box({ layout: 'row', gap: 1, valign: 'baseline' }, text('heading', value), text('body', label)), text('small', 'Одне речення пояснення', { color: 'muted' }));

/** header — секцію завжди ставлять на початок сторінки. */
export const sections: ReadonlyArray<{ name: string; header?: true; make: () => Tree }> = [
  { name: 'Порожня', make: () => section({}) },
  { name: 'Шапка', header: true, make: () => section({ pad: 1, stick: true, divider: true, menu: true }, box({ layout: 'row', align: 'between' }, box({ layout: 'row', gap: 1, keep: true }, image('icon:sparkles', { size: 's', color: 'accent' }), text('subheading', 'Назва')), box({ layout: 'row', gap: 2 }, button('Про нас', '', { button: 'link' }), button('Контакти', '', { button: 'link' })))) },
  { name: 'Перший екран', make: () => section({ tone: 'tint', pad: 4 }, box({ layout: 'grid', cols: [1, 1], gap: 4, valign: 'center' }, box({ layout: 'column' }, text('title', 'Скажіть головне'), text('body', 'Одне-два речення: що це й для кого.'), button('Головна дія')), image('', { ratio: 'landscape' }))) },
  { name: 'Обкладинка', make: () => section({ tone: 'dark', height: 'screen', align: 'center' }, text('title', 'Скажіть головне'), text('body', 'Одне-два речення: що це й для кого.'), button('Головна дія')) },
  { name: 'Текст', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), text('body')) },
  { name: 'Фото й текст', make: () => section({}, box({ layout: 'grid', cols: [1, 1], gap: 4, valign: 'center' }, image('', { ratio: 'landscape' }), box({ layout: 'column' }, text('heading', 'Заголовок'), text('body')))) },
  { name: 'Картки', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' }, ...['Перше', 'Друге', 'Третє'].map(name => card(text('subheading', name), text('body'))))) },
  { name: 'Переваги', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' }, benefit('star', 'Перше'), benefit('clock', 'Друге'), benefit('heart', 'Третє'))) },
  { name: 'Роботи', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1], gap: 2, valign: 'stretch' }, work('Перша робота'), work('Друга робота'))) },
  { name: 'Тарифи', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1], gap: 2, valign: 'stretch' }, plan('Базовий', '500 грн', false), plan('Повний', '900 грн', true))) },
  { name: 'Цифри', make: () => section({}, box({ layout: 'grid', cols: [1, 1, 1], gap: 3 }, fact('8', 'років'), fact('64', 'роботи'), fact('94%', 'повертаються'))) },
  { name: 'Галерея', make: () => section({}, box({ layout: 'grid', cols: [1, 1, 1], gap: 1 }, ...Array.from({ length: 6 }, () => image('', { ratio: 'square' })))) },
  { name: 'Рядки', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), box({ layout: 'column', gap: 1 }, pair('Перше', 'значення'), line(), pair('Друге', 'значення'), line(), pair('Третє', 'значення'))) },
  { name: 'Заклик', make: () => section({ tone: 'accent', align: 'center' }, text('heading', 'Що зробити далі?'), button('Головна дія')) },
  { name: 'Підвал', make: () => section({ tone: 'dark', pad: 2 }, grid([1, 1], text('subheading', 'Назва'), text('small', 'Адреса, телефон, пошта'))) },
];
