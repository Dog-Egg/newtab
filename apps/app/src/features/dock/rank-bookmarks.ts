import type { BrowserBookmarkItem } from "../../bookmarks/bookmark-tree";
import {
  BOOKMARK_USAGE_HALF_LIFE_MS,
  type BookmarkUsage,
} from "../../bookmarks/bookmark-usage";

function usedBookmarks(bookmarks: BrowserBookmarkItem[], usage: BookmarkUsage) {
  return bookmarks.flatMap((bookmark) => {
    const entry = Object.prototype.hasOwnProperty.call(
      usage.entries,
      bookmark.id,
    )
      ? usage.entries[bookmark.id]
      : undefined;
    return entry ? [{ bookmark, entry }] : [];
  });
}

type UsedBookmark = ReturnType<typeof usedBookmarks>[number];

function byRecency(a: UsedBookmark, b: UsedBookmark) {
  return (
    b.entry.lastUpdated - a.entry.lastUpdated ||
    (a.bookmark.id < b.bookmark.id ? -1 : a.bookmark.id > b.bookmark.id ? 1 : 0)
  );
}

export function recentBookmarks(
  bookmarks: BrowserBookmarkItem[],
  usage: BookmarkUsage,
) {
  return usedBookmarks(bookmarks, usage)
    .sort(byRecency)
    .slice(0, 10)
    .map(({ bookmark }) => bookmark);
}

export function rankBookmarks(
  bookmarks: BrowserBookmarkItem[],
  usage: BookmarkUsage,
) {
  // All scores decay at the same rate. Compare in log space at a common
  // reference time to retain ordering even after years without clicks.
  const reference = Object.values(usage.entries).reduce(
    (latest, entry) => Math.max(latest, entry.lastUpdated),
    0,
  );
  return usedBookmarks(bookmarks, usage)
    .map(({ bookmark, entry }) => ({
      bookmark,
      entry,
      weight:
        Math.log2(entry.score) +
        (entry.lastUpdated - reference) / BOOKMARK_USAGE_HALF_LIFE_MS,
    }))
    .sort((a, b) => b.weight - a.weight || byRecency(a, b))
    .slice(0, 10)
    .map(({ bookmark }) => bookmark);
}
