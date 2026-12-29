import { renderToStaticMarkup } from 'react-dom/server.browser';
import { pageCss } from '../core/css';
import menuRuntime from '../core/menu.js?raw';
import runtime from '../core/slider.js?raw';
import { photosOf, type Page } from '../core/model';
import baseCss from '../core/page.css?inline';
import { PageView } from '../core/View';
import { dataUrl, photoData } from './assets';
import { face, fontFiles } from './fonts';

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

/** Готова сторінка одним файлом: без редактора, фото та шрифти всередині. */
export async function toHtml(page: Page): Promise<string> {
  const used = new Set(Object.values(page.nodes).flatMap(node => (node.kind === 'image' ? photosOf(node).map(p => p.src) : node.kind === 'box' ? node.photo : '')).filter(src => !!src && !src.startsWith('icon:')) as string[]);
  const photos = new Map(await Promise.all([...used].map(async src => [src, await photoData(src)] as const)));
  const needsFont = page.theme.heading === 'fixel' || page.theme.body === 'fixel' || Object.values(page.nodes).some(node => node.look.font === 'fixel');
  const fonts = needsFont ? await Promise.all(fontFiles.map(async ([family, weight, url]) => face(family, weight, await dataUrl(new URL(url, location.href).href)))) : [];
  const body = renderToStaticMarkup(<PageView page={page} photo={src => photos.get(src)} />);
  const sliders = body.includes('class="image carousel"')
    ? `<script type="module">${runtime}\ndocument.querySelectorAll('.carousel').forEach(root => slider(root));</script>` : '';
  const menu = body.includes('class="menu-toggle"')
    ? `<script type="module">${menuRuntime}\ndocument.querySelectorAll('.menu-toggle').forEach(button => mobileMenu(button));</script>` : '';
  return `<!DOCTYPE html>\n<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(page.title || 'Сторінка')}</title><style>${fonts.join('')}${baseCss}${pageCss(page)}</style></head><body>${body}${sliders}${menu}</body></html>`;
}

const fileUrl = async (page: Page) => URL.createObjectURL(new Blob([await toHtml(page)], { type: 'text/html' }));

export async function preview(page: Page) {
  // Вкладку відкриваємо одразу: після очікування браузер вважав би її рекламою.
  const tab = open('', '_blank');
  const url = await fileUrl(page);
  if (tab) tab.location.href = url;
}
export async function download(page: Page) {
  const link = document.createElement('a');
  link.href = await fileUrl(page);
  link.download = `${(page.title || 'сторінка').replace(/[\\/:*?"<>|]/g, '')}.html`;
  link.click();
}
