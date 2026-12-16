import { STORAGE_KEYS } from "../storage/keys";
import {
  parseBookmarkUsage,
  updateBookmarkUsage,
} from "../bookmarks/bookmark-usage";
import {
  BOOKMARK_USAGE_MESSAGE_TYPES,
  bookmarkUsageMessageSchema,
} from "../bookmarks/bookmark-usage-messages";
import { getBookmarkTree } from "../platform/chrome-bookmarks";
import { getChromeStorage, setChromeStorage } from "../platform/chrome-storage";

// One writer serializes clicks from all new tabs, including bookmark cleanup.
let pending: Promise<unknown> = Promise.resolve();
function updateUsage(bookmarkId?: string) {
  const operation = pending.then(async () => {
    const tree = await getBookmarkTree();
    const stored = parseBookmarkUsage(
      await getChromeStorage(STORAGE_KEYS.bookmarkUsage),
    );
    const next = updateBookmarkUsage(stored, tree, bookmarkId);
    if (next !== stored)
      await setChromeStorage(STORAGE_KEYS.bookmarkUsage, next);
    return next;
  });
  pending = operation.catch(() => {});
  return operation;
}

export function registerBookmarkUsage() {
  chrome.runtime.onMessage.addListener(
    (message: unknown, _sender, sendResponse) => {
      const result = bookmarkUsageMessageSchema.safeParse(message);
      if (!result.success) return;
      const request = result.data;
      void updateUsage(
        request.type === BOOKMARK_USAGE_MESSAGE_TYPES.record
          ? request.bookmarkId
          : undefined,
      ).then(
        (usage) =>
          sendResponse(
            request.type === BOOKMARK_USAGE_MESSAGE_TYPES.read
              ? { usage }
              : { success: true },
          ),
        (error: unknown) =>
          sendResponse({
            error: error instanceof Error ? error.message : String(error),
          }),
      );
      return true;
    },
  );
  const cleanup = () => {
    void updateUsage().catch((error: unknown) =>
      console.error("Failed to clean bookmark usage", error),
    );
  };
  chrome.bookmarks.onRemoved.addListener(cleanup);
}
