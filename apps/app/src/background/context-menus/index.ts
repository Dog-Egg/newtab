import { settingsStorage } from "../../features/settings/storage";
import { searchStorage } from "../../features/search/storage";
import {
  chromeStorage,
  onChromeStorageChange,
} from "../../platform/chrome-storage";
import { getLocaleFromLanguage } from "../../i18n/locale";
import { createRefreshScheduler } from "../context-menu-refresh";
import { removeAllContextMenus } from "./chrome";
import {
  createSelectedTextSearchMenu,
  handleSelectedTextSearchMenuClick,
} from "./selected-text-search-menu";

const menuItems = { settings: settingsStorage, search: searchStorage };
const defaultLocale = getLocaleFromLanguage(chrome.i18n.getUILanguage());

async function rebuildContextMenus() {
  const { settings, search } = await chromeStorage.readMany(menuItems);
  await removeAllContextMenus();
  await createSelectedTextSearchMenu(search, settings.locale ?? defaultLocale);
}

const refreshContextMenus = createRefreshScheduler(
  rebuildContextMenus,
  (error) => {
    console.error("Failed to refresh context menu", error);
  },
);

export function registerContextMenus() {
  chrome.runtime.onInstalled.addListener(refreshContextMenus);
  chrome.runtime.onStartup.addListener(refreshContextMenus);

  onChromeStorageChange(Object.values(menuItems), refreshContextMenus);
  chrome.contextMenus.onClicked.addListener((info) => {
    handleSelectedTextSearchMenuClick(info);
  });
}
