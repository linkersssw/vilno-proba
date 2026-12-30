// Власні фото людини. Лежать у цьому браузері окремо від сторінки: у пам’ять, де лежить вона, фото не вмістилися б.

import { useCallback, useMemo, useState } from 'react';
import { PHOTOS, type PhotoBook } from '../core/looks.ts';
import { newId } from '../core/model.ts';

interface Stored {
  id: string;
  name: string;
  type: string;
  data: ArrayBuffer;
}

/** Фото в такому вигляді лягає у файл із копією сайту. */
export interface PhotoCopy {
  id: string;
  name: string;
  data: string;
}

const STORE = 'photos';
/** Більше на сайті не видно, а з телефона фото приходять по 5 МБ. */
const LONGEST = 1600;

async function ask<T>(mode: IDBTransactionMode, what: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('vilno-proba', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const work = base.transaction(STORE, mode);
      const request = what(work.objectStore(STORE));
      work.oncomplete = () => resolve(request.result);
      work.onabort = () => reject(work.error);
    });
  } finally {
    base.close();
  }
}

const entry = ({ name, type, data }: Stored) => ({ name, own: true, url: URL.createObjectURL(new Blob([data], { type })) });

/** Фото, збережені раніше. Якщо браузер сховища не дає, редактор усе одно відкривається. */
export async function loadPhotos(): Promise<PhotoBook> {
  const late = new Promise<Stored[]>((resolve) => setTimeout(() => resolve([]), 1500));
  try {
    const stored = await Promise.race([ask<Stored[]>('readonly', (store) => store.getAll()), late]);
    return Object.fromEntries(stored.map((photo) => [photo.id, entry(photo)]));
  } catch {
    return {};
  }
}

/** Зменшує фото. Разом із цим зникає й схована в ньому інформація: місце зйомки, модель телефона. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Прозоре тло в JPEG стало б чорним.
    const type = /jpe?g|hei[cf]/.test(file.type) || !isSeeThrough(image) ? 'image/jpeg' : 'image/webp';
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Фото не перетворилося'))), type, 0.84));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function isSeeThrough(image: HTMLImageElement): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const paper = canvas.getContext('2d')!;
  paper.drawImage(image, 0, 0, 48, 48);
  return paper.getImageData(0, 0, 48, 48).data.some((value, index) => index % 4 === 3 && value < 250);
}

async function keep(photo: Stored): Promise<boolean> {
  try {
    await ask('readwrite', (store) => store.put(photo));
    return true;
  } catch {
    return false;
  }
}

export function usePhotos(saved: PhotoBook) {
  const [own, setOwn] = useState(saved);
  const book = useMemo<PhotoBook>(() => ({ ...own, ...PHOTOS }), [own]);

  /** Додає фото. kept: false — воно є на сторінці, але після закриття вкладки зникне. */
  const add = useCallback(async (file: File): Promise<{ id: string; kept: boolean }> => {
    const blob = await shrink(file);
    const photo: Stored = { id: `own-${newId()}`, name: file.name.replace(/\.\w+$/, ''), type: blob.type, data: await blob.arrayBuffer() };
    setOwn((old) => ({ [photo.id]: entry(photo), ...old }));
    return { id: photo.id, kept: await keep(photo) };
  }, []);

  /** Повертає фото з файлу-копії. */
  const restore = useCallback(async (copies: PhotoCopy[]): Promise<boolean> => {
    let kept = true;
    for (const { id, name, data } of copies) {
      const blob = await (await fetch(data)).blob();
      const photo: Stored = { id, name, type: blob.type, data: await blob.arrayBuffer() };
      setOwn((old) => ({ ...old, [id]: entry(photo) }));
      kept = (await keep(photo)) && kept;
    }
    return kept;
  }, []);

  return { book, add, restore };
}
