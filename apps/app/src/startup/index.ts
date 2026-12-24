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
import { observeMany } from "@project/storage";

export async function initializeApp() {
  let storageFailed = false;
  const { snapshot, ready, unsubscribe } = observeMany(
    {
      settings: settingsStorage,
      dock: dockStorage,
      search: searchStorage,
      wallpaper: wallpaperStorage,
      usage: usageStorage,
    },
    {
      settings: applySettings,
      dock: (value) => useDockStore.setState(value),
      search: (value) => useSearchSettingsStore.setState(value, true),
      wallpaper: useWallpapersStore.getState().syncWallpaper,
    },
    (error) => {
      storageFailed = true;
      console.error("Failed to sync preferences", error);
    },
  );

  // Web 内置书签需要已保存的语言，扩展可以并行读取原生书签树。
  if (__PLATFORM__ === "web") await ready;
  const disposeBookmarks = initializeBookmarks(
    snapshot.then(({ usage }) => usage),
  );

  await ready;
  const disposeNavigation = initializeBookmarkNavigation();
  if (storageFailed) window.alert(i18n.t("app.loadFailed"));

  return () => {
    unsubscribe();
    disposeBookmarks();
    disposeNavigation();
  };
}
