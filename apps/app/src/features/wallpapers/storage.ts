import { STORAGE_KEYS } from "../../storage/keys";
import { platform } from "@platform";
import { wallpapersSchema, type StoredWallpaper } from "./schema";

const randomWallpaperLock = "wallpapers:random";
let pendingWrite = Promise.resolve();

export async function readStoredWallpaper() {
  return wallpapersSchema.parse(
    await platform.localStorage.read(STORAGE_KEYS.wallpapers),
  );
}

export async function readInitialWallpaper() {
  try {
    return await readStoredWallpaper();
  } catch (error) {
    console.error("[wallpapers] Failed to read saved wallpaper", error);
    return wallpapersSchema.parse(undefined);
  }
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
    await platform.localStorage.write(STORAGE_KEYS.wallpapers, {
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
