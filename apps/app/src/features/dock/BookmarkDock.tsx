import { useMemo } from "react";
import { useDockStore } from "./store";
import { Dock } from "./Dock";
import { useBookmarksStore } from "../../bookmarks/store";
import { rankBookmarks, recentBookmarks } from "./rank-bookmarks";

export function BookmarkDock() {
  const mode = useDockStore((state) => state.mode);
  const bookmarks = useBookmarksStore((state) => state.bookmarks);
  const usage = useBookmarksStore((state) => state.usage);
  const topBookmarks = useMemo(() => {
    if (mode === "off") return [];
    return mode === "recent"
      ? recentBookmarks(bookmarks, usage)
      : rankBookmarks(bookmarks, usage);
  }, [bookmarks, usage, mode]);
  const recordBookmarkClick = useBookmarksStore(
    (state) => state.recordBookmarkClick,
  );

  if (mode === "off") return null;

  return (
    <Dock
      items={topBookmarks}
      onActivate={({ id }) => recordBookmarkClick(id)}
    />
  );
}
