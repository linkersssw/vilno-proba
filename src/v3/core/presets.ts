import { box, button, image, line, text, type Look, type Tree } from './model';
import { sectionLook } from './ops';

/* Готові набори — лише швидкий початок. Усередині ті самі п’ять елементів, тож кожен можна розібрати й змінити. */

const section = (look: Look, ...children: Tree[]) => box({ ...sectionLook, ...look }, ...children);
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
  { name: 'Шапка', header: true, make: () => section({ layout: 'zones', pad: 1, stick: true, divider: true, menu: true },
    { children: [], node: { ...image('icon:sparkles', { size: 's', color: 'accent' }).node, name: 'Логотип' } },
    text('subheading', 'Назва сайту'), button('Головна', '', { zone: 'end', button: 'link', underline: false }),
    button('Про нас', '', { zone: 'end', button: 'link', underline: false }), button('Контакти', '', { zone: 'end' })) },
  { name: 'Перший екран', make: () => section({ layout: 'columns', cols: [1, 1], tone: 'tint', pad: 4, valign: 'center' },
    text('title', 'Скажіть головне'), text('body', 'Одне-два речення про вас і вашу роботу.'),
    button('Замовити'), button('Детальніше', '', { button: 'outline' }), image('art:hills', { ratio: 'landscape', zone: 'end' })) },
  { name: 'Шапка по центру', header: true, make: () => section({ layout: 'zones', pad: 1, divider: true },
    image('icon:leaf', { size: 's' }), text('subheading', 'Назва сайту', { zone: 'center' }), button('Написати', '', { zone: 'end', button: 'outline' })) },
  { name: 'Обкладинка', make: () => section({ tone: 'dark', height: 'screen', align: 'center' }, text('title', 'Скажіть головне'), text('body', 'Одне-два речення: що це й для кого.'), button('Головна дія')) },
  { name: 'Текст', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), text('body')) },
  { name: 'Фото й текст', make: () => section({ layout: 'columns', cols: [1, 1] }, image('', { ratio: 'landscape' }), text('heading', 'Заголовок', { zone: 'end' }), text('body', '', { zone: 'end' })) },
  { name: 'Картки', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' }, ...['Перше', 'Друге', 'Третє'].map(name => card(text('subheading', name), text('body'))))) },
  { name: 'Переваги', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' }, benefit('star', 'Перше'), benefit('clock', 'Друге'), benefit('heart', 'Третє'))) },
  { name: 'Роботи', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1], gap: 2, valign: 'stretch' }, work('Перша робота'), work('Друга робота'))) },
  { name: 'Тарифи', make: () => section({}, text('heading', 'Заголовок'), box({ layout: 'grid', cols: [1, 1], gap: 2, valign: 'stretch' }, plan('Базовий', '500 грн', false), plan('Повний', '900 грн', true))) },
  { name: 'Цифри', make: () => section({}, box({ layout: 'grid', cols: [1, 1, 1], gap: 3 }, fact('8', 'років'), fact('64', 'роботи'), fact('94%', 'повертаються'))) },
  { name: 'Галерея', make: () => section({ layout: 'grid', cols: [1, 1, 1], gap: 1 }, ...Array.from({ length: 6 }, () => image('', { ratio: 'square' }))) },
  { name: 'Рядки', make: () => section({ width: 'narrow' }, text('heading', 'Заголовок'), box({ layout: 'column', gap: 1 }, pair('Перше', 'значення'), line(), pair('Друге', 'значення'), line(), pair('Третє', 'значення'))) },
  { name: 'Заклик', make: () => section({ tone: 'accent', align: 'center' }, text('heading', 'Що зробити далі?'), button('Головна дія')) },
  { name: 'Відгук', make: () => section({ align: 'center', tone: 'tint', width: 'narrow' }, image('icon:heart', { size: 's' }), text('subheading', '«Тут буде відгук клієнта»'), text('body', 'Ім’я клієнта')) },
  { name: 'Часті питання', make: () => section({ width: 'narrow' }, text('heading', 'Часті питання'), text('subheading', 'Як замовити?'), text('body', 'Опишіть перший крок.'), line(), text('subheading', 'Скільки це триває?'), text('body', 'Вкажіть орієнтовні терміни.')) },
  { name: 'Контакти', make: () => section({ layout: 'zones', pad: 2, tone: 'tint', menu: false }, text('heading', 'На зв’язку'), button('Написати', 'hello@example.com', { zone: 'end' })) },
  { name: 'Підвал', make: () => section({ layout: 'zones', tone: 'dark', pad: 2 }, text('subheading', 'Назва'), text('small', 'Адреса, телефон, пошта', { zone: 'end' })) },
];

export const layouts: { name: string; look: Look }[] = [
  { name: 'По зонах', look: { layout: 'zones', pad: 1 } },
  { name: 'У ряд', look: { layout: 'row', align: 'center' } },
  { name: 'Дві колонки', look: { layout: 'columns', cols: [1, 1] } },
  { name: 'Три колонки', look: { layout: 'columns', cols: [1, 1, 1] } },
  { name: '30 / 70', look: { layout: 'columns', cols: [3, 7] } },
  { name: 'Сітка', look: { layout: 'grid', cols: [1, 1, 1] } },
];
