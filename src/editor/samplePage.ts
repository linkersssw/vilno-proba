import type { Page } from '../core/page.ts';

export const samplePage: Page = {
  blocks: [
    {
      id: 'welcome',
      rows: [
        { columns: [[{ id: 'heading', kind: 'heading', text: 'Завтра ваш велосипед знову поїде' }]] },
        {
          columns: [
            [
              {
                id: 'text',
                kind: 'text',
                text: 'Ремонтуємо міські й гірські велосипеди. Привозьте ввечері, а зранку скажемо ціну й термін.',
              },
            ],
          ],
        },
        { columns: [[{ id: 'book', kind: 'button', text: 'Записатися', look: 'filled' }]] },
        { columns: [[{ id: 'prices', kind: 'button', text: 'Ціни на ремонт', look: 'outlined' }]] },
      ],
    },
  ],
};
