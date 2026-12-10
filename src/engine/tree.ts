import type { AppData, Sphere, WheelKey } from '../model/types';

/** Folders directly inside parentId (null = top level), in their order. */
export const childrenOf = (data: AppData, parentId: string | null): Sphere[] =>
  data.spheres.filter((s) => (s.parentId ?? null) === parentId).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

/** The folder and every folder inside it, at any depth. */
export const withDescendants = (data: AppData, id: string): Set<string> => {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const s of data.spheres) if (s.parentId && out.has(s.parentId) && !out.has(s.id)) (out.add(s.id), (grew = true));
  }
  return out;
};

/** From the top folder down to this one. */
export const ancestry = (data: AppData, id: string): Sphere[] => {
  const out: Sphere[] = [];
  let cur = data.spheres.find((s) => s.id === id);
  for (let i = 0; cur && i < 20; i++) {
    out.unshift(cur);
    cur = cur.parentId ? data.spheres.find((s) => s.id === cur!.parentId) : undefined;
  }
  return out;
};

/** "Бизнес › Клиенты". */
export const folderPath = (data: AppData, id: string): string => ancestry(data, id).map((s) => s.name).join(' › ');

/** The top-level folder a folder sits in. */
export const rootOf = (data: AppData, id: string): string => ancestry(data, id)[0]?.id ?? id;

/** A subfolder without its own wheel sphere counts toward its parent's. */
export const wheelOf = (data: AppData, id: string): WheelKey | null => {
  for (const s of ancestry(data, id).reverse()) if (s.wheel) return s.wheel;
  return null;
};
