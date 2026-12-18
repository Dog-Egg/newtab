import { usageStorage, updateBookmarkUsage } from "../bookmarks/bookmark-usage";
import { bookmarkUsageMessageSchema } from "../bookmarks/bookmark-usage-messages";
import { getBookmarkTree } from "../platform/chrome-bookmarks";
import { chromeStorage } from "../platform/chrome-storage";

// One writer serializes clicks from all new tabs, including bookmark cleanup.
let pending: Promise<unknown> = Promise.resolve();
function updateUsage(bookmarkId?: string) {
  const operation = pending.then(async () => {
    const [tree, stored] = await Promise.all([
      getBookmarkTree(),
      chromeStorage.read(usageStorage),
    ]);
    const next = updateBookmarkUsage(stored, tree, bookmarkId);
    if (next !== stored) await chromeStorage.write(usageStorage, next);
  });
  pending = operation.catch(() => {});
  return operation;
}

export function registerBookmarkUsage() {
  chrome.runtime.onMessage.addListener(
    (message: unknown, _sender, sendResponse) => {
      const result = bookmarkUsageMessageSchema.safeParse(message);
      if (!result.success) return;
      void updateUsage(result.data.bookmarkId).then(
        () => sendResponse({ success: true }),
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
