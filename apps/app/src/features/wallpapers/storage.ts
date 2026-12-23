import type { StorageItem } from "../../storage/storage";
import { STORAGE_KEYS } from "../../storage/keys";
import { platform } from "@platform";
import { wallpapersSchema, type StoredWallpaper } from "./schema";

let pendingWrite = Promise.resolve();

export const wallpaperStorage = {
  key: STORAGE_KEYS.wallpapers,
  storage: { extension: "local", web: "localStorage" },
  schema: wallpapersSchema,
} satisfies StorageItem;

export function scheduleNext(intervalMs: number | undefined) {
  if (intervalMs === undefined) return;
  return {
    intervalMs,
    nextSwitchAt: Math.min(Date.now() + intervalMs, Number.MAX_SAFE_INTEGER),
  };
}

export function updateStoredWallpaper(
  update: (current: StoredWallpaper) => Partial<StoredWallpaper> | undefined,
) {
  async function write() {
    const current = await platform.storage.read(wallpaperStorage);
    const patch = update(current);
    if (!patch) return;

    const { url, overlayOpacity, autoSwitch } = { ...current, ...patch };
    const next = {
      ...(url !== undefined ? { url } : {}),
      overlayOpacity,
      ...(autoSwitch ? { autoSwitch } : {}),
    };
    await platform.storage.write(wallpaperStorage, next);
    return next;
  }

  // Keep read/merge/write atomic across tabs without blocking edits during image requests.
  if (navigator.locks)
    return navigator.locks.request(STORAGE_KEYS.wallpapers, write);

  const nextWrite = pendingWrite.then(write);
  pendingWrite = nextWrite.then(
    () => {},
    () => {},
  );
  return nextWrite;
}
