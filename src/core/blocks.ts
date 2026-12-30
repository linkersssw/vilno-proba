// Елементи й готові блоки, з яких починають. Зібрані з тих самих частин, що й решта сторінки,
// тому після додавання в них можна змінити все. Слова підказують, що написати замість них.

import type { Spot } from './actions.ts';
import { setList } from './list.ts';
import { make, type Item, type Look, type Page, type Place, type Target, type Width } from './model.ts';
import { parentOf, pathTo } from './tree.ts';

export interface Part {
  id: string;
  name: string;
  build: () => Item;
  /** Ширина просто в блоці сторінки: на всю сторінку елемент був би завеликий. */
  onBlock?: Width;
}

const text = (words: string, look: Partial<Look> = {}, place: Partial<Place> = {}) => make('text', { content: { text: words }, look, place });
const huge = (words: string) => text(words, { text: 'huge' });
const title = (words: string, place: Partial<Place> = {}) => text(words, { text: 'title' }, place);
const heading = (words: string) => text(words, { text: 'heading' });
const lead = (words: string) => text(words, { text: 'lead' });
const muted = (words: string, size: Look['text'] = 'body') => text(words, { text: size, color: 'muted' });
const button = (words: string, look: Look['button'] = 'filled', place: Partial<Place> = {}) => make('button', { content: { text: words }, look: { button: look }, place });
const photo = (ratio: Look['ratio'], place: Partial<Place> = {}) => make('photo', { look: { ratio, corners: 'site' }, place });
const box = (name: string, place: Partial<Place>, children: Item[], look: Partial<Look> = {}) => make('box', { name, place, look, children });

/** Повторює картку для кожного запису й робить із них список однакових. */
function list<T>(name: string, place: Partial<Place>, records: T[], card: (record: T) => Item): Item {
  const item = box(name, place, records.map(card));
  return setList({ site: { palette: '', fonts: '', corners: '' }, items: [item] }, item.id, true).items[0]!;
}

export const PARTS: Part[] = [
  { id: 'title', name: 'Заголовок', build: () => title('Новий заголовок') },
  { id: 'text', name: 'Текст', build: () => text('Напиши тут свій текст') },
  { id: 'button', name: 'Кнопка', build: () => button('Кнопка') },
  { id: 'photo', name: 'Фото', onBlock: '1/2', build: () => photo('wide') },
  { id: 'columns', name: 'Дві колонки', build: () => box('Дві колонки', { mode: 'row', align: 'stretch', gap: 3 }, [box('Колонка', {}, []), box('Колонка', {}, [])]) },
  {
    id: 'card',
    name: 'Картка',
    onBlock: '1/3',
    build: () => box('Картка', { pad: 2 }, [photo('wide'), heading('Назва'), muted('Одне речення про це.')], { fill: 'card', corners: 'site' }),
  },
  { id: 'box', name: 'Контейнер', build: () => make('box', { place: { pad: 3 }, look: { fill: 'soft', corners: 'site' } }) },
  { id: 'badge', name: 'Наліпка', build: () => make('badge', { content: { text: 'Новинка' }, look: { fill: 'accent' } }) },
  { id: 'line', name: 'Лінія', build: () => make('line') },
];

/** Новий елемент такий, щоб одразу виглядав доречно там, куди стане. */
export function fitted(page: Page, part: Part, spot: Spot, target: Target): Item {
  const item = part.build();
  const hostId = spot.type === 'in' ? spot.parentId : (parentOf(page, spot.targetId)?.id ?? null);
  const host = pathTo(page.items, hostId);
  const onBlock = host.length === 0 || (host.length === 1 && host[0]!.place.mode === 'column');
  const place = { ...item.place };
  if (part.onBlock && onBlock) place.width = part.onBlock;
  // Ряд із контейнерів на телефоні сам складається. Доданий на екрані телефона має стояти поруч і там.
  if (item.kind === 'box' && place.mode === 'row' && target !== 'desktop') place.phoneFlow = 'row';
  return { ...item, place };
}

export const EMPTY_BLOCK: Part = { id: 'empty', name: 'Порожній блок', build: () => box('Новий блок', { pad: 5 }, []) };

export const READY: Part[] = [
  {
    id: 'header',
    name: 'Шапка',
    build: () =>
      make('box', {
        name: 'Шапка',
        role: 'header',
        place: { mode: 'row', align: 'center', gap: 4, pad: 2, sticky: true },
        look: { fill: 'base' },
        children: [heading('Твоя назва'), text('Про нас', {}, { before: 'edge' }), text('Ціни'), text('Контакти'), button('Написати')],
      }),
  },
  {
    id: 'hero-photo',
    name: 'Слова й фото',
    build: () =>
      box('Перший екран', { mode: 'row', align: 'center', pad: 5, gap: 5 }, [
        box('Слова', { width: '1/2', gap: 3 }, [
          huge('Скажи головне одним реченням'),
          lead('Кому це потрібно й чому саме в тебе. Двох речень досить.'),
          box('Кнопки', { mode: 'row', align: 'center', gap: 3 }, [button('Замовити'), button('Дізнатися більше', 'plain')]),
        ]),
        photo('square', { width: '1/2' }),
      ]),
  },
  {
    id: 'hero-center',
    name: 'По центру',
    build: () =>
      box('Перший екран', { align: 'center', along: 'center', height: 'half', pad: 6, gap: 3, inner: 'narrow' }, [huge('Назва твоєї справи'), lead('Одне речення про те, що людина тут отримає.'), button('Почати')], { fill: 'glow' }),
  },
  {
    id: 'hero-over',
    name: 'Слова на фото',
    build: () =>
      box('Перший екран', { along: 'end', height: 'full', pad: 6, gap: 3 }, [huge('Покажи місце або річ, яку любиш'), lead('Велике фото скаже більше за довгий текст.'), button('Завітати')], { fill: 'photo', shade: 'some' }),
  },
  {
    id: 'cards',
    name: 'Картки товарів',
    build: () =>
      box('Товари', { pad: 6, gap: 4 }, [
        title('Що в тебе можна купити'),
        list('Картки', { mode: 'row', align: 'stretch', gap: 3 }, ['Перша назва', 'Друга назва', 'Третя назва'], (name) =>
          box('Картка', { pad: 2 }, [
            photo('wide'),
            heading(name),
            muted('Одне речення, чим ця річ гарна.'),
            box('Низ картки', { mode: 'row', align: 'center', before: 'edge' }, [heading('000 грн'), button('Замовити', 'filled', { before: 'edge' })]),
          ], { fill: 'card', corners: 'site' })),
      ], { fill: 'soft' }),
  },
  {
    id: 'story',
    name: 'Текст і фото',
    build: () =>
      box('Розповідь', { mode: 'row', align: 'center', pad: 6, gap: 5 }, [
        photo('wide', { width: '1/2' }),
        box('Слова', { width: '1/2', gap: 3 }, [title('Розкажи, як ти це робиш'), text('З чого, скільки часу, чиїми руками. Подробиці запам’ятовуються краще за гарні слова.'), button('Подивитися більше', 'outline')]),
      ]),
  },
  {
    id: 'reasons',
    name: 'Переваги',
    build: () =>
      box('Переваги', { mode: 'row', align: 'start', pad: 6, gap: 5 }, [
        title('Чому обирають саме тебе', { width: '1/3' }),
        list('Причини', { width: '2/3', gap: 3 }, [
          ['Перша причина', 'Поясни її одним-двома реченнями, без загальних слів.'],
          ['Друга причина', 'Добре, коли тут є число, строк або гарантія.'],
          ['Третя причина', 'Або те, чого немає в інших.'],
        ], ([name, about]) => box('Причина', { gap: 1 }, [make('line'), heading(name!), muted(about!)])),
      ]),
  },
  {
    id: 'gallery',
    name: 'Галерея',
    build: () =>
      box('Галерея', { pad: 6, gap: 4 }, [
        title('Покажи, як це виглядає'),
        box('Фото', { mode: 'grid', gap: 2, phoneFlow: 'two' }, [photo('free', { span: 7, rows: 2 }), photo('free', { span: 5, rows: 2 }), photo('free', { span: 5, rows: 2 }), photo('free', { span: 7, rows: 2 })]),
      ]),
  },
  {
    id: 'reviews',
    name: 'Відгуки',
    build: () =>
      box('Відгуки', { pad: 6, gap: 4 }, [
        title('Що кажуть люди'),
        list('Слова людей', { mode: 'row', align: 'stretch', gap: 3 }, [
          'Встав сюди справжні слова покупця. Коротко й про конкретне.',
          'Другий відгук краще про інше: про доставку, пакунок чи спілкування.',
        ], (words) => box('Відгук', { pad: 4, gap: 3 }, [lead(words), text('Ім’я, місто', { text: 'small', color: 'muted' }, { before: 'edge' })], { fill: 'card', corners: 'site' })),
      ], { fill: 'soft' }),
  },
  {
    id: 'prices',
    name: 'Ціни',
    build: () =>
      box('Ціни', { pad: 6, gap: 4 }, [
        title('Скільки це коштує'),
        list('Варіанти', { mode: 'row', align: 'stretch', gap: 3 }, ['Простий', 'Звичайний', 'Повний'], (name) => {
          const main = name === 'Звичайний';
          const card = box('Варіант', { pad: 4, gap: 2 }, [heading(name), title('000 грн'), muted('Напиши, що входить, одним реченням.'), button('Вибрати', 'filled', { before: 'edge' })], { fill: main ? 'dark' : 'soft', corners: 'site' });
          return main ? { ...card, apart: true } : card;
        }),
      ]),
  },
  {
    id: 'questions',
    name: 'Питання',
    build: () =>
      box('Питання', { pad: 6, gap: 4, inner: 'narrow' }, [
        title('Часті питання'),
        list('Відповіді', { gap: 3 }, ['Скільки чекати?', 'Як оплатити?', 'Чи можна повернути?'], (question) => box('Питання', { gap: 1 }, [make('line'), heading(question), muted('Напиши чесну відповідь одним-двома реченнями.')])),
      ]),
  },
  {
    id: 'action',
    name: 'Заклик',
    build: () => box('Заклик', { mode: 'row', align: 'center', pad: 5, gap: 4 }, [title('Лишилося тільки написати'), button('Написати', 'filled', { before: 'edge' })], { fill: 'accent' }),
  },
  {
    id: 'contacts',
    name: 'Контакти',
    build: () => {
      const link = (words: string) => make('text', { content: { text: words, href: words }, look: { text: 'lead' } });
      return box('Контакти', { mode: 'row', align: 'start', pad: 6, gap: 5 }, [
        box('Слова', { width: '1/2', gap: 2 }, [title('Як нас знайти'), muted('Щодня з 10 до 19')]),
        box('Зв’язок', { width: '1/2', gap: 2 }, [link('+380 00 000 00 00'), link('poshta@example.com'), lead('Місто, вулиця, будинок')]),
      ]);
    },
  },
  {
    id: 'footer',
    name: 'Підвал',
    build: () =>
      make('box', {
        name: 'Підвал',
        role: 'footer',
        place: { mode: 'row', align: 'center', pad: 4, gap: 3 },
        look: { fill: 'dark' },
        children: [heading('Твоя назва'), text('Місто, вулиця, будинок', { text: 'small', color: 'muted' }, { before: 'edge' })],
      }),
  },
];
