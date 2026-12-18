import { webBookmarkUsage, webBookmarks } from "../bookmarks/web-bookmarks";
import { getLocaleFromLanguage } from "../i18n/locale";
import type { Platform } from "./types";
import { webStorage } from "./web-storage";

const defaultLocale = getLocaleFromLanguage(
  new URLSearchParams(window.location.search).get("lang") ?? "en",
);

export const platform: Platform = {
  bookmarkUsage: webBookmarkUsage,
  search: {},
  defaultLocale,
  bookmarks: webBookmarks,
  storage: webStorage,
};
