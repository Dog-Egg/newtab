import { useMemo } from "react";
import { Dock } from "../../components/Dock";
import { useBookmarksStore } from "../../bookmarks/store";
import { rankBookmarks } from "./rank-bookmarks";

export function BookmarkDock() {
  const bookmarks = useBookmarksStore((state) => state.bookmarks);
  const usage = useBookmarksStore((state) => state.usage);
  const topBookmarks = useMemo(
    () => rankBookmarks(bookmarks, usage),
    [bookmarks, usage],
  );
  const recordBookmarkClick = useBookmarksStore(
    (state) => state.recordBookmarkClick,
  );

  return (
    <Dock
      items={topBookmarks}
      onActivate={({ id }) => recordBookmarkClick(id)}
    />
  );
}
