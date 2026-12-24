import { storage } from "../../storage/storage";
import { STORAGE_KEYS } from "../../storage/keys";
import { wallpapersSchema, type StoredWallpaper } from "./schema";

export const wallpaperArea = "local";

export const wallpaperStorage = storage.define({
  key: STORAGE_KEYS.wallpapers,
  storage: { extension: wallpaperArea, web: "localStorage" },
  parse: wallpapersSchema.parse,
});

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
  return wallpaperStorage.set((current) => {
    const patch = update(current);
    if (!patch) return;

    const { url, overlayOpacity, autoSwitch } = { ...current, ...patch };
    return {
      ...(url !== undefined ? { url } : {}),
      overlayOpacity,
      ...(autoSwitch ? { autoSwitch } : {}),
    };
  });
}
