import { useSyncExternalStore } from 'react';
import { art } from '../core/art';

/* Фото лежать окремо від сторінки, у ній лише номер. Тому сторінка легка, а «Скасувати» не множить мегабайти. */

const open = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('vilno-proba-3', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('photos');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const run = async <T,>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open;
  return new Promise<T>((resolve, reject) => {
    const request = act(db.transaction('photos', mode).objectStore('photos'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const urls = new Map<string, string>();
const asked = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

export function photoUrl(src: string): string | undefined {
  if (src.startsWith('art:')) return art[src.slice(4)];
  if (!urls.has(src) && !asked.has(src)) {
    asked.add(src);
    run<Blob | undefined>('readonly', store => store.get(src)).then(blob => {
      if (!blob) return;
      urls.set(src, URL.createObjectURL(blob));
      version++;
      listeners.forEach(listen => listen());
    }, () => asked.delete(src));
  }
  return urls.get(src);
}
/** Перемальовує того, хто показує фото, коли вони дочиталися. */
export const usePhotos = () => useSyncExternalStore(listen => { listeners.add(listen); return () => listeners.delete(listen); }, () => version);

/** Зменшує й зберігає. Повертає номер, за яким фото знайде сторінка. */
export async function addPhoto(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1920 / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(out => (out ? resolve(out) : reject(new Error('no blob'))), 'image/webp', .84));
  const id = `photo-${crypto.randomUUID()}`;
  await run('readwrite', store => store.put(blob, id));
  urls.set(id, URL.createObjectURL(blob));
  return id;
}

export async function dataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
/** Для готового файла: чекає, доки фото прочитається зі сховища. */
export async function photoData(src: string): Promise<string | undefined> {
  const ready = photoUrl(src);
  if (ready) return dataUrl(ready);
  const blob = await run<Blob | undefined>('readonly', store => store.get(src));
  return blob && dataUrl(URL.createObjectURL(blob));
}
