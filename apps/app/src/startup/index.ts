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
import { useWallpapersStore } from "../features/wallpapers/store";
import i18n from "../i18n";
import type { Storage, StorageItem } from "../storage/storage";

export async function initializeApp() {
  const { storage } = platform;
  const preferences = initializePreferences(storage);

  // Web 版要用保存的语言生成内置书签标题，扩展版可以并行读取书签树和配置。
  if (storage.platform === "web") await preferences.ready;
  const disposeBookmarks = initializeBookmarks(preferences.usage);

  const { storageFailed } = await preferences.ready;
  const disposeNavigation = initializeBookmarkNavigation();

  if (storageFailed) {
    window.alert(i18n.t("app.loadFailed"));
  }

  return function dispose() {
    preferences.dispose();
    disposeBookmarks();
    disposeNavigation();
  };
}

function initializePreferences(storage: Storage) {
  // 这些配置在启动后仍需监听变化。书签使用记录只在这里读取一次。
  const synced = {
    settings: subscribeBeforeRead(storage, settingsStorage, applySettings),
    dock: subscribeBeforeRead(storage, dockStorage, (value) =>
      useDockStore.setState(value),
    ),
    search: subscribeBeforeRead(storage, searchStorage, (value) =>
      useSearchSettingsStore.setState(value, true),
    ),
    wallpaper: subscribeBeforeRead(
      storage,
      wallpaperStorage,
      useWallpapersStore.getState().syncWallpaper,
    ),
  };

  let storageFailed = false;
  const snapshot = storage.readMany(
    { ...synced, usage: usageStorage },
    (error) => {
      storageFailed = true;
      console.error("Failed to read startup settings", error);
    },
  );

  // 书签模块复用这次批量读取的结果，无需等到语言切换完成。
  const usage = snapshot.then((values) => values.usage);
  const ready = snapshot.then(async (values) => {
    synced.dock.initialize(values.dock);
    synced.search.initialize(values.search);
    void synced.wallpaper.initialize(values.wallpaper);
    await synced.settings.initialize(values.settings);
    return { storageFailed };
  });

  return {
    usage,
    ready,
    dispose: () => Object.values(synced).forEach((item) => item.dispose()),
  };
}

// 先订阅再读取，避免漏掉其他标签页在读取期间写入的变更。
function subscribeBeforeRead<T>(
  storage: Storage,
  item: StorageItem<T>,
  apply: (value: T, isInitial: boolean) => void | Promise<void>,
) {
  let pending: { value: T } | undefined;
  let initialized = false;

  const dispose = storage.subscribe(item, (value) => {
    if (initialized) void apply(value, false);
    else pending = { value };
  });

  function initialize(storedValue: T) {
    initialized = true;
    // 读取期间可能收到多次变更，优先用最后一次收到的值，避免旧快照覆盖它。
    const initialValue = pending ? pending.value : storedValue;
    pending = undefined;
    return apply(initialValue, true);
  }

  return { ...item, initialize, dispose };
}
