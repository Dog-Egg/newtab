import { STORAGE_KEYS } from "../storage/keys";
import { webLocalStorage } from "../platform/web-storage";
import { parseBookmarkUsage, updateBookmarkUsage } from "./bookmark-usage";
import { readStoredWebBookmarks } from "./web-bookmarks";

function updateUsage(bookmarkId?: string) {
  const stored = parseBookmarkUsage(
    webLocalStorage.read(STORAGE_KEYS.bookmarkUsage),
  );
  const next = updateBookmarkUsage(
    stored,
    readStoredWebBookmarks(),
    bookmarkId,
  );
  if (next !== stored) webLocalStorage.write(STORAGE_KEYS.bookmarkUsage, next);
  return next;
}

export const webBookmarkUsage = {
  read: async () => updateUsage(),
  record: async (bookmarkId: string) => {
    updateUsage(bookmarkId);
  },
};
