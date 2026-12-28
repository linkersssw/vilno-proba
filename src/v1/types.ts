// Така сама будова сторінки, як у Vilno: так легше буде перенести.
export interface Offer { id: string; title: string; price: number | null; isStartingPrice: boolean; durationMinutes: number | null }
export interface PageLink { title: string; url: string }
interface Base { id: string; title: string; enabled: boolean }
export interface AboutBlock extends Base { type: 'about'; text: string }
export interface ServicesBlock extends Base { type: 'services' }
export interface ContactsBlock extends Base { type: 'contacts'; phone: string; email: string; links: PageLink[] }
export type PageBlock = AboutBlock | ServicesBlock | ContactsBlock;
export interface PageContent { name: string; tagline: string; blocks: PageBlock[]; footer: string }
export interface Draft { content: PageContent; offers: Offer[] }

export const HEADER = '@header';
export const FOOTER = '@footer';
export const kinds = { about: 'Текст', services: 'Послуги', contacts: 'Контакти' } as const;
export const blockName = (block: PageBlock) => block.title.trim() || kinds[block.type];
