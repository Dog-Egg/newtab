import type { StorageItem } from "../../storage/storage";
import { STORAGE_KEYS } from "../../storage/keys";
import { platform } from "@platform";
import { wallpapersSchema, type StoredWallpaper } from "./schema";

const randomWallpaperLock = "wallpapers:random";
let pendingWrite = Promise.resolve();

export const wallpaperStorage = {
  key: STORAGE_KEYS.wallpapers,
  storage: { extension: "local", web: "localStorage" },
  schema: wallpapersSchema,
} satisfies StorageItem;

export function readStoredWallpaper() {
  return platform.storage.read(wallpaperStorage);
}

export async function withRandomWallpaperLock(run: () => Promise<void>) {
  await navigator.locks?.request(
    randomWallpaperLock,
    { ifAvailable: true },
    (lock) => (lock ? run() : undefined),
  );
}

export function updateStoredWallpaper(
  update: (current: StoredWallpaper) => Partial<StoredWallpaper> | undefined,
) {
  async function write() {
    const current = await readStoredWallpaper();
    const patch = update(current);
    if (!patch) return;

    const { url, overlayOpacity, autoSwitch } = { ...current, ...patch };
    await platform.storage.write(wallpaperStorage, {
      ...(url !== undefined ? { url } : {}),
      overlayOpacity,
      ...(autoSwitch ? { autoSwitch } : {}),
    });
    return patch;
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
