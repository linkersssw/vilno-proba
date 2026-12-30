// Приклад сайту для проби. Магазин і всі тексти вигадані.

import { setList } from './list.ts';
import { make, type Item, type Page } from './model.ts';

function card(id: string, name: string, about: string, price: string, photo: string, badge?: string): Item {
  return make('box', {
    id,
    name: 'Картка',
    place: { mode: 'column', pad: 2, gap: 2, width: '1/3' },
    look: { fill: 'card', corners: 'site' },
    children: [
      make('photo', { id: `${id}-photo`, content: { photo }, look: { ratio: 'wide', corners: 'site' } }),
      make('text', { id: `${id}-name`, name: 'Назва', content: { text: name }, look: { text: 'heading' } }),
      make('text', { id: `${id}-about`, name: 'Опис', content: { text: about }, look: { color: 'muted' } }),
      make('box', {
        id: `${id}-bottom`,
        name: 'Низ картки',
        place: { mode: 'row', align: 'center', gap: 2, before: 'edge' },
        children: [
          make('text', { id: `${id}-price`, name: 'Ціна', content: { text: price }, look: { text: 'heading' } }),
          make('button', { id: `${id}-buy`, content: { text: 'Купити' }, place: { before: 'edge' } }),
        ],
      }),
      ...(badge
        ? [
            make('badge', {
              id: `${id}-badge`,
              content: { text: badge },
              place: { over: { x: 'end', y: 'start', dx: 1, dy: -1 } },
              look: { fill: 'accent', tilt: 1 },
            }),
          ]
        : []),
    ],
  });
}

export function samplePage(): Page {
  const page: Page = {
    site: { palette: 'dusk', fonts: 'bold', corners: 'soft' },
    items: [
      make('box', {
        id: 'header',
        name: 'Шапка',
        role: 'header',
        place: { mode: 'row', align: 'center', gap: 4, pad: 2, sticky: true },
        look: { fill: 'base' },
        children: [
          make('text', { id: 'logo', name: 'Назва', content: { text: 'Жевріє' }, look: { text: 'heading' } }),
          make('text', { id: 'link-goods', content: { text: 'Товари', to: 'goods' }, place: { before: 'edge' } }),
          make('text', { id: 'link-evening', content: { text: 'Наш вечір', to: 'evening' } }),
          make('text', { id: 'link-contacts', content: { text: 'Контакти', to: 'contacts' } }),
          make('button', { id: 'header-buy', content: { text: 'Купити', to: 'goods' } }),
        ],
      }),
      make('box', {
        id: 'hero',
        name: 'Перший екран',
        place: { mode: 'row', align: 'center', pad: 5, gap: 5 },
        children: [
          make('box', {
            id: 'hero-words',
            name: 'Слова',
            place: { gap: 3, width: '1/2' },
            children: [
              make('text', { id: 'hero-title', name: 'Заголовок', content: { text: 'Світло, яке нікуди не поспішає' }, look: { text: 'huge' } }),
              make('text', {
                id: 'hero-about',
                content: { text: 'Соєві свічки ручної роботи. Одна горить два тижні вечорів і пахне лісом після дощу.' },
                look: { text: 'lead' },
              }),
              make('box', {
                id: 'hero-buttons',
                name: 'Кнопки',
                place: { mode: 'row', align: 'center', gap: 3 },
                children: [
                  make('button', { id: 'hero-buy', content: { text: 'Вибрати свічку', to: 'goods' } }),
                  make('button', { id: 'hero-more', content: { text: 'Як ми їх робимо', to: 'evening' }, look: { button: 'plain' } }),
                ],
              }),
            ],
          }),
          make('box', {
            id: 'hero-panel',
            name: 'Панель зі свічкою',
            place: { width: '1/2', height: 'half', pad: 3 },
            look: { fill: 'glow', corners: 'site' },
            phone: { place: { height: 'half' } },
            children: [
              make('photo', {
                id: 'hero-candle',
                name: 'Свічка',
                content: { photo: 'candle' },
                place: { width: '1/2', over: { x: 'center', y: 'end', dx: 0, dy: 7 } },
              }),
              make('badge', {
                id: 'hero-badge',
                content: { text: 'Горить 48 годин' },
                place: { over: { x: 'start', y: 'start', dx: -1, dy: 3 } },
                look: { fill: 'accent', tilt: -1 },
              }),
            ],
          }),
        ],
      }),
      make('box', {
        id: 'goods',
        name: 'Товари',
        place: { pad: 6, gap: 4 },
        look: { fill: 'soft' },
        children: [
          make('text', { id: 'goods-title', name: 'Заголовок', content: { text: 'Три свічки на зиму' }, look: { text: 'title' } }),
          make('box', {
            id: 'cards',
            name: 'Картки',
            place: { mode: 'row', align: 'stretch', gap: 3 },
            children: [
              card('card-1', 'Сутінки', 'Кедр і дим. Горить у склі, яке потім стане склянкою.', '420 грн', 'jar', 'Беруть найчастіше'),
              card('card-2', 'Туман', 'Лаванда й холодне повітря. Три ґноти в керамічній чаші.', '680 грн', 'bowl'),
              card('card-3', 'Троє', 'Набір різної висоти, щоб поставити поруч.', '540 грн', 'trio'),
            ],
          }),
        ],
      }),
      make('box', {
        id: 'evening',
        name: 'Наш вечір',
        place: { pad: 6, gap: 4 },
        children: [
          make('text', { id: 'evening-title', name: 'Заголовок', content: { text: 'Вечір починається із сірника' }, look: { text: 'title' } }),
          make('box', {
            id: 'evening-grid',
            name: 'Галерея',
            place: { mode: 'grid', gap: 2 },
            children: [
              make('box', {
                id: 'cell-window',
                name: 'Велика частина',
                place: { span: 7, rows: 3, pad: 4, along: 'end', gap: 1 },
                look: { fill: 'photo', shade: 'some', corners: 'site' },
                content: { photo: 'window' },
                phone: { place: { height: 'half' } },
                children: [
                  make('text', { id: 'cell-window-title', content: { text: 'За вікном сніг, а вдома тепло' }, look: { text: 'heading' } }),
                  make('text', { id: 'cell-window-about', content: { text: 'Ллємо свічки малими партіями, по сорок на тиждень.' } }),
                ],
              }),
              make('photo', { id: 'cell-match', content: { photo: 'match' }, place: { span: 5, rows: 2 }, look: { corners: 'site', ratio: 'free' } }),
              make('box', {
                id: 'cell-quote',
                name: 'Порада',
                place: { span: 5, rows: 1, pad: 3, along: 'center' },
                look: { fill: 'accent', corners: 'site' },
                children: [make('text', { id: 'cell-quote-text', content: { text: 'Перший раз дай свічці погоріти дві години' }, look: { text: 'heading' } })],
              }),
            ],
          }),
        ],
      }),
      make('box', {
        id: 'contacts',
        name: 'Підвал',
        role: 'footer',
        place: { mode: 'row', align: 'center', pad: 5, gap: 3 },
        look: { fill: 'dark' },
        children: [
          make('text', { id: 'contacts-title', content: { text: 'Заходь на світло' }, look: { text: 'title' } }),
          make('text', { id: 'contacts-place', content: { text: 'Вигадана вулиця, 7\nЩодня з 10 до 19' }, place: { before: 'edge' } }),
        ],
      }),
    ],
  };
  return setList(page, 'cards', true);
}
