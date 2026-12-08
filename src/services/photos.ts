import { Platform } from 'react-native';

/**
 * Photos live in the browser's IndexedDB, not with the rest of the data:
 * localStorage holds only ~5 MB, a few phone photos would fill it.
 * Each photo is shrunk to 1600 px JPEG first (~200–400 KB).
 */
const DB = 'skr-photos';
const STORE = 'photos';
export const photosSupported = Platform.OS === 'web' && typeof indexedDB !== 'undefined';

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

const cache = new Map<string, string>();

export async function getPhoto(id: string): Promise<string | null> {
  if (cache.has(id)) return cache.get(id)!;
  if (!photosSupported) return null;
  const v = (await tx<string | undefined>('readonly', (s) => s.get(id) as IDBRequest<string | undefined>)) ?? null;
  if (v) cache.set(id, v);
  return v;
}

export async function putPhoto(id: string, dataUrl: string): Promise<void> {
  cache.set(id, dataUrl);
  await tx('readwrite', (s) => s.put(dataUrl, id));
}

export async function deletePhoto(id: string): Promise<void> {
  cache.delete(id);
  if (photosSupported) await tx('readwrite', (s) => s.delete(id));
}

/** Reads an image file and shrinks it to a JPEG data URL. */
export function shrink(file: File, max = 1600, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not an image'));
    };
    img.src = url;
  });
}

/** Opens the iPhone picker (camera or library), stores the chosen photos, returns their ids. */
export function pickPhotos(): Promise<string[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
      const ids: string[] = [];
      for (const f of Array.from(input.files ?? [])) {
        try {
          const id = `ph_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
          await putPhoto(id, await shrink(f));
          ids.push(id);
        } catch {
          // skip files that are not images
        }
      }
      resolve(ids);
    };
    input.click();
  });
}
