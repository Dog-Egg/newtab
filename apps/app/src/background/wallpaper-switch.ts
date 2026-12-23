import { pickPopularWallpaper } from "../features/wallpapers/gallery/api";
import { DEFAULT_WALLPAPER_URL } from "../features/wallpapers/preload-wallpaper";
import type { StoredWallpaper } from "../features/wallpapers/schema";
import {
  scheduleNext,
  updateStoredWallpaper,
  wallpaperStorage,
} from "../features/wallpapers/storage";

const alarmName = "wallpaper-switch";

async function schedule(autoSwitch: StoredWallpaper["autoSwitch"]) {
  if (autoSwitch)
    return chrome.alarms.create(alarmName, {
      when: autoSwitch.nextSwitchAt,
      periodInMinutes: autoSwitch.intervalMs / 60000,
    });
  return chrome.alarms.clear(alarmName);
}

async function restoreOrSwitch() {
  // Advance the deadline under the storage lock so concurrent startup and
  // alarm events share one attempt, even if the network request fails.
  const claimed = await updateStoredWallpaper((stored) => {
    const plan = stored.autoSwitch;
    if (!plan || plan.nextSwitchAt > Date.now()) {
      void schedule(plan);
      return;
    }
    return { autoSwitch: scheduleNext(plan.intervalMs) };
  });
  const plan = claimed?.autoSwitch;
  if (!plan) return;

  const url = await pickPopularWallpaper(
    claimed.url ?? DEFAULT_WALLPAPER_URL,
    AbortSignal.timeout(20000),
  );
  if (!url) return;
  await updateStoredWallpaper((latest) => {
    if (
      latest.url === claimed.url &&
      latest.autoSwitch?.nextSwitchAt === plan.nextSwitchAt &&
      latest.autoSwitch.intervalMs === plan.intervalMs
    )
      return { url };
  });
}

export function registerWallpaperSwitch() {
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[wallpaperStorage.key];
    if (area !== wallpaperStorage.storage.extension || !change) return;
    const before = wallpaperStorage.schema.parse(change.oldValue).autoSwitch;
    const after = wallpaperStorage.schema.parse(change.newValue).autoSwitch;
    if (
      before?.intervalMs !== after?.intervalMs ||
      before?.nextSwitchAt !== after?.nextSwitchAt
    ) {
      return schedule(after);
    }
  });
  chrome.runtime.onInstalled.addListener(restoreOrSwitch);
  chrome.runtime.onStartup.addListener(restoreOrSwitch);
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === alarmName) return restoreOrSwitch();
  });
}
