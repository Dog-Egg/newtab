import { getLocaleFromLanguage } from "../i18n/locale";
import { chromeBookmarkUsage } from "./chrome-bookmark-usage";
import { chromeBookmarks } from "./chrome-bookmarks";
import { chromeStorage } from "./chrome-storage";
import type { Platform } from "./types";

const defaultLocale = getLocaleFromLanguage(chrome.i18n.getUILanguage());

export const platform: Platform = {
  bookmarkUsage: chromeBookmarkUsage,
  defaultLocale,
  search: {
    browserSearch: (text) =>
      chrome.search.query({ text, disposition: "CURRENT_TAB" }),
  },
  bookmarks: chromeBookmarks,
  storage: chromeStorage,
};
