import type { Draft } from './types';

/** Вигадана майстриня: з неї починається пісочниця. */
export const sample: Draft = {
  content: {
    name: 'Олена Коваль',
    tagline: 'Манікюр і педикюр у Львові. Працюю сама, тому ніхто не чекає в черзі.',
    blocks: [
      {
        type: 'about', id: 'about', title: 'Про мене', enabled: true,
        text: 'Роблю нігті шостий рік. Найбільше люблю короткі, доглянуті, без зайвого.\n\nІнструменти стерилізую після кожної людини. Каву чи чай зроблю, поки сохне лак.',
      },
      { type: 'services', id: 'services', title: 'Послуги', enabled: true },
      {
        type: 'contacts', id: 'contacts', title: 'Контакти', enabled: true,
        phone: '+380 67 000 00 00', email: 'olena@example.com',
        links: [{ title: 'Instagram', url: 'https://instagram.com/example' }],
      },
    ],
    footer: 'вул. Зелена, 10. Дзвоніть із 10:00 до 19:00.',
  },
  offers: [
    { id: 'o1', title: 'Манікюр з покриттям', price: 650, isStartingPrice: false, durationMinutes: 90 },
    { id: 'o2', title: 'Педикюр', price: 800, isStartingPrice: false, durationMinutes: 120 },
    { id: 'o3', title: 'Догляд без покриття', price: 350, isStartingPrice: true, durationMinutes: 45 },
  ],
};
