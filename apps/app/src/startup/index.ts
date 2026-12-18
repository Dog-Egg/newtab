import { platform } from "@platform";
import { usageStorage } from "../bookmarks/bookmark-usage";
import { initializeBookmarks } from "../bookmarks/store";
import { dockStorage, useDockStore } from "../features/dock/store";
import { initializeBookmarkNavigation } from "../features/launcher/bookmark-navigation-store";
import { searchStorage } from "../features/search/storage";
import { useSearchSettingsStore } from "../features/search/use-search-engine-settings";
import { settingsStorage } from "../features/settings/storage";
import { applySettings } from "../features/settings/store";
import { wallpaperStorage } from "../features/wallpapers/storage";
import {
  useWallpapersStore,
  wallpaperSnapshot,
} from "../features/wallpapers/store";
import type { StorageItem } from "../storage/storage";

const startupItems = {
  settings: settingsStorage,
  dock: dockStorage,
  search: searchStorage,
  wallpaper: wallpaperStorage,
  usage: usageStorage,
};

export async function initializeApp() {
  const { storage } = platform;
  const disposers: (() => void)[] = [];

  // Changes received during the read take precedence over the snapshot.
  function subscribeBeforeRead<T>(
    item: StorageItem<T>,
    apply: (value: T, isInitial: boolean) => void | Promise<void>,
  ) {
    let pending: { value: T } | undefined;
    let initialized = false;

    disposers.push(
      storage.subscribe(item, (value) => {
        if (initialized) void apply(value, false);
        else pending = { value };
      }),
    );

    return (storedValue: T) => {
      initialized = true;
      const initialValue = pending ? pending.value : storedValue;
      pending = undefined;
      return apply(initialValue, true);
    };
  }

  const initSettings = subscribeBeforeRead(settingsStorage, applySettings);
  const initDock = subscribeBeforeRead(dockStorage, (value) =>
    useDockStore.setState(value),
  );
  const initSearch = subscribeBeforeRead(searchStorage, (value) =>
    useSearchSettingsStore.setState(value, true),
  );

  let storageFailed = false;
  const snapshotPromise = storage.readMany(startupItems, (error) => {
    storageFailed = true;
    console.error("Failed to read startup settings", error);
  });
  const usagePromise = snapshotPromise.then((snapshot) => snapshot.usage);

  // Chrome can read the bookmark tree in parallel with storage.
  if (storage.platform === "extension") {
    disposers.push(initializeBookmarks(usagePromise));
  }

  const snapshot = await snapshotPromise;
  initDock(snapshot.dock);
  initSearch(snapshot.search);
  useWallpapersStore.setState(wallpaperSnapshot(snapshot.wallpaper));
  await initSettings(snapshot.settings);

  // Web needs the saved locale to generate built-in bookmark titles.
  if (storage.platform === "web") {
    disposers.push(initializeBookmarks(usagePromise));
  }
  disposers.push(initializeBookmarkNavigation());

  return {
    storageFailed,
    dispose: () => disposers.forEach((dispose) => dispose()),
  };
}
