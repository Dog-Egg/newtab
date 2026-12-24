import { updateBookmarkUsage } from "../bookmarks/bookmark-usage";
import { bookmarkUsageMessageSchema } from "../bookmarks/bookmark-usage-messages";
import { getBookmarkTree } from "../platform/chrome-bookmarks";

export function registerBookmarkUsage() {
  chrome.runtime.onMessage.addListener(
    (message: unknown, _sender, sendResponse) => {
      const result = bookmarkUsageMessageSchema.safeParse(message);
      if (!result.success) return;
      void updateBookmarkUsage(getBookmarkTree, result.data.bookmarkId).then(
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
    void updateBookmarkUsage(getBookmarkTree).catch((error: unknown) =>
      console.error("Failed to clean bookmark usage", error),
    );
  };
  chrome.bookmarks.onRemoved.addListener(cleanup);
}
