import type { MouseEvent } from "react";
import { useBookmarksStore } from "./store";

function canOpenBookmark(url: string) {
  try {
    return new URL(url, document.baseURI).protocol !== "javascript:";
  } catch {
    return false;
  }
}

export async function activateBookmark(
  { id, url }: { id: string; url: string },
  event?: MouseEvent<HTMLAnchorElement>,
) {
  if (!canOpenBookmark(url)) {
    event?.preventDefault();
    return;
  }
  const recorded = useBookmarksStore.getState().recordBookmarkClick(id);
  // 扩展由后台完成写入。中键和组合键保留浏览器原生行为。
  if (event) {
    if (
      __PLATFORM__ === "extension" ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
  }
  if (__PLATFORM__ === "web") await recorded;
  window.open(url, "_parent", "noreferrer");
}
