import type { Page } from '../core/page.ts';
import bicycle from './bicycle.jpg';

export const siteName = 'Веломайстерня';

export const samplePage: Page = {
  blocks: [
    {
      id: 'welcome',
      name: 'Перший екран',
      rows: [
        {
          columns: [
            [{ id: 'photo', kind: 'photo', src: bicycle, alt: 'Жовтий велосипед у майстерні' }],
            [
              { id: 'heading', kind: 'heading', text: 'Завтра ваш велосипед знову поїде' },
              {
                id: 'text',
                kind: 'text',
                text: 'Ремонтуємо міські й гірські велосипеди. Привозьте ввечері, а зранку скажемо ціну й термін.',
              },
              { id: 'book', kind: 'button', text: 'Записатися', look: 'filled' },
              { id: 'prices', kind: 'button', text: 'Ціни на ремонт', look: 'outlined' },
            ],
          ],
        },
      ],
    },
  ],
};
