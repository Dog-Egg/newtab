import type { Platform } from "./types";
import type { BookmarkUsageMessage } from "../bookmarks/bookmark-usage-messages";

export const chromeBookmarkUsage: Platform["bookmarkUsage"] = {
  async record(bookmarkId) {
    const response = await chrome.runtime.sendMessage({
      type: "bookmark-usage:record",
      bookmarkId,
    } satisfies BookmarkUsageMessage);
    if (!response?.success)
      throw new Error(response?.error ?? "No bookmark usage response");
  },
};
