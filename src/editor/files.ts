// Копія сайту у файлі: єдиний спосіб перенести його в інший браузер чи на інший телефон.

import type { PhotoBook } from '../core/looks.ts';
import type { Page } from '../core/model.ts';
import { readPage } from '../core/saved.ts';
import { flat } from '../core/tree.ts';
import type { PhotoCopy } from './photos.ts';

const usedPhotos = (page: Page) => new Set(flat(page.items).map((item) => item.content.photo ?? ''));

async function asText(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function saveFile(page: Page, book: PhotoBook): Promise<void> {
  const photos: PhotoCopy[] = [];
  for (const id of usedPhotos(page)) {
    const photo = book[id];
    if (photo?.own) photos.push({ id, name: photo.name, data: await asText(photo.url) });
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify({ vilno: 1, page, photos })], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `vilno-${new Date().toLocaleDateString('sv')}.json`;
  link.click();
  // Телефон забирає файл не відразу, тому адресу прибираємо згодом.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const isCopy = (value: unknown): value is PhotoCopy => {
  const { id, name, data } = (value ?? {}) as Partial<PhotoCopy>;
  return typeof id === 'string' && typeof name === 'string' && typeof data === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(data);
};

/** Читає файл-копію. null — це не сайт із редактора. */
export async function readFile(file: File): Promise<{ page: Page; photos: PhotoCopy[] } | null> {
  try {
    const data = JSON.parse(await file.text()) as { page?: unknown; photos?: unknown };
    const page = readPage(data.page);
    return page && { page, photos: Array.isArray(data.photos) ? data.photos.filter(isCopy) : [] };
  } catch {
    return null;
  }
}
