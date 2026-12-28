import { box, button, image, line, text, type Look, type Page, type Tree } from './model';
import { build, sectionLook } from './ops';
import { themes } from './theme';

/* Три сторінки різної складності з тих самих п’яти елементів. Усі назви, адреси й ціни вигадані. */

const section = (look: Look, ...children: Tree[]) => box({ ...sectionLook, ...look }, ...children);
const named = (key: string, name: string, tree: Tree): Tree => ({ ...tree, key, node: { ...tree.node, name } });
const link = (label: string, to: string) => button(label, to, { button: 'link' });
const row = (left: string, right: string) => box({ layout: 'row', align: 'between' }, text('body', left), text('body', right));
const rows = (...pairs: [string, string][]) => box({ layout: 'column', gap: 1 }, ...pairs.flatMap(([a, b], i) => (i ? [line(), row(a, b)] : [row(a, b)])));
const point = (title: string, about: string) => box({ layout: 'column', gap: 1, pad: 2, tone: 'page' }, text('subheading', title), text('body', about, { color: 'muted' }));

export const samples: Record<string, { name: string; make: () => Page }> = {
  card: {
    name: 'Проста',
    make: () => build('Ілля Савчук', themes.Барвінок!, [
      section({ width: 'narrow', height: 'screen', align: 'center', gap: 2 },
        image('art:face', { ratio: 'square', size: 25, round: 'full' }),
        text('title', 'Ілля Савчук', { textSize: 4 }),
        text('body', 'Малюю книжки для дітей і для тих, хто колись ними був.'),
        button('Подивитися роботи', 'https://example.com/portfolio'),
        button('Написати листа', 'illia@example.com', { button: 'outline' })),
    ]),
  },
  event: {
    name: 'Середня',
    make: () => build('Тиха субота', themes.Шавлія!, [
      section({ tone: 'tint', pad: 4 },
        box({ layout: 'grid', cols: [3, 2], gap: 4, valign: 'center' },
          box({ layout: 'column' },
            text('title', 'Тиха субота за містом'),
            text('body', 'Один день без телефонів: ліс, спільний обід і вогнище. Збираємо пів сотні людей двічі на рік.'),
            box({ layout: 'row', gap: 1 }, button('Взяти участь', 'https://example.com/join'), button('Програма дня', '#plan', { button: 'outline' }))),
          image('art:hills', { ratio: 'portrait' }))),
      named('plan', 'Програма', section({ width: 'narrow' },
        text('heading', 'Як мине день'),
        rows(['9:30', 'Автобус від вокзалу'], ['11:00', 'Прогулянка лісом, шість кілометрів'], ['14:00', 'Обід, який готуємо разом'], ['18:00', 'Вогнище й дорога додому']))),
      section({ tone: 'dark' },
        box({ layout: 'grid', cols: [1, 1], gap: 4 }, text('heading', 'Що взяти з собою'),
          { node: { kind: 'text', role: 'body', list: 'bullet', look: {}, runs: [{ text: 'Зручне взуття\nТеплу кофту на вечір\n' }, { text: 'Свою чашку', bold: true }] }, children: [] })),
      section({ align: 'center' }, text('heading', 'Наступна субота — 15 травня'), text('body', 'Лишилося 12 місць.'), button('Взяти участь', 'https://example.com/join')),
    ]),
  },
  product: {
    name: 'Складна',
    make: () => build('Кошик', themes.Смерека!, [
      section({ pad: 1 }, box({ layout: 'row', align: 'between' }, text('subheading', 'Кошик'),
        box({ layout: 'row', gap: 2 }, link('Як це працює', '#how'), link('Ціни', '#price'), link('Питання', '#ask')))),
      section({ tone: 'accent', pad: 4 },
        box({ layout: 'grid', cols: [1, 1], gap: 4, valign: 'center' },
          box({ layout: 'column' },
            text('title', 'Овочі з ферми до ваших дверей'),
            text('body', 'Щочетверга привозимо те, що зібрали зранку. Без підписки на рік: пропустити тиждень можна одним повідомленням.'),
            box({ layout: 'row', gap: 2 }, button('Замовити кошик', '#price'), link('Подивитися, що всередині', '#how'))),
          image('art:basket', { ratio: 'landscape' }))),
      named('how', 'Як це працює', section({ tone: 'tint' },
        text('heading', 'Чотири дні від грядки до столу'),
        box({ layout: 'grid', cols: [1, 1, 1], gap: 2, valign: 'stretch' },
          point('Понеділок', 'Надсилаємо перелік того, що достигло. Зайве викреслюєте.'),
          point('Середа', 'Збираємо кошики на фермі, не на складі.'),
          point('Четвер', 'Привозимо з 17:00 до 21:00 й забираємо порожній кошик.')))),
      section({},
        box({ layout: 'grid', cols: [2, 3], gap: 4, valign: 'center' },
          image('art:hills', { ratio: 'square' }),
          box({ layout: 'column' },
            text('heading', 'Чотири родини, одне поле'),
            text('body', 'Вирощуємо тридцять культур на дев’яти гектарах. Приїхати й подивитися можна щосуботи.'),
            box({ layout: 'grid', cols: [1, 1], gap: 2 },
              box({ layout: 'column', gap: 0 }, text('heading', '30', { color: 'accent' }), text('small', 'культур за сезон')),
              box({ layout: 'column', gap: 0 }, text('heading', '14 км', { color: 'accent' }), text('small', 'від поля до міста')))))),
      named('price', 'Ціни', section({ tone: 'tint' },
        text('heading', 'Оберіть розмір'),
        box({ layout: 'grid', cols: [1, 1], gap: 2, valign: 'stretch' },
          box({ layout: 'column', pad: 3, tone: 'page' }, text('subheading', 'Малий'), text('title', '420 грн', { textSize: 4 }), rows(['Вага', '4–5 кг'], ['На скількох', '1–2']), button('Замовити малий', 'hello@example.com', { button: 'outline' })),
          box({ layout: 'column', pad: 3, tone: 'dark' }, text('subheading', 'Великий'), text('title', '690 грн', { textSize: 4 }), rows(['Вага', '8–9 кг'], ['На скількох', '3–5']), button('Замовити великий', 'hello@example.com'))))),
      named('ask', 'Питання', section({ width: 'narrow' },
        text('heading', 'Що питають найчастіше'),
        text('subheading', 'А якщо щось зіпсується дорогою?'), text('body', 'Надішліть фото того ж дня, і ми повернемо гроші за цю частину.'), line(),
        text('subheading', 'Чи можна замовити один раз?'), text('body', 'Так. Кожен кошик — окреме замовлення.'))),
      section({ tone: 'dark', pad: 2 }, box({ layout: 'row', align: 'between' }, text('small', 'Кошик, вигадана ферма'), button('+380 67 000 00 00', '+380 67 000 00 00', { button: 'link' }))),
    ]),
  },
  empty: { name: 'З нуля', make: () => build('Моя сторінка', themes.Шавлія!, []) },
};
