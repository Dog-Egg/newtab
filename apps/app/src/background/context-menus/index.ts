import { STORAGE_KEYS } from "../../storage/keys";
import { getLocaleFromLanguage } from "../../i18n/locale";
import { settingsSchema } from "../../features/settings/schema";
import { createRefreshScheduler } from "../context-menu-refresh";
import { getLocalStorage, removeAllContextMenus } from "./chrome";
import {
  createSelectedTextSearchMenu,
  handleSelectedTextSearchMenuClick,
  SELECTED_TEXT_SEARCH_MENU_STORAGE_KEYS,
} from "./selected-text-search-menu";

const CONTEXT_MENU_STORAGE_KEYS = [
  STORAGE_KEYS.settings,
  ...SELECTED_TEXT_SEARCH_MENU_STORAGE_KEYS,
];
const defaultLocale = getLocaleFromLanguage(chrome.i18n.getUILanguage());

async function rebuildContextMenus() {
  const items = await getLocalStorage(CONTEXT_MENU_STORAGE_KEYS);
  const { locale = defaultLocale } = settingsSchema.parse(
    items[STORAGE_KEYS.settings],
  );

  await removeAllContextMenus();
  await createSelectedTextSearchMenu(items, locale);
}

const refreshContextMenus = createRefreshScheduler(
  rebuildContextMenus,
  (error) => {
    console.error("Failed to refresh context menu", error);
  },
);

function shouldRefreshContextMenus(
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
) {
  return (
    areaName === "local" &&
    CONTEXT_MENU_STORAGE_KEYS.some((key) => changes[key])
  );
}

function handleContextMenuClick(info: chrome.contextMenus.OnClickData) {
  handleSelectedTextSearchMenuClick(info);
}

export function registerContextMenus() {
  chrome.runtime.onInstalled.addListener(refreshContextMenus);
  chrome.runtime.onStartup.addListener(refreshContextMenus);

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (shouldRefreshContextMenus(changes, areaName)) {
      refreshContextMenus();
    }
  });

  chrome.contextMenus.onClicked.addListener(handleContextMenuClick);
}
