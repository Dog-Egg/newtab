// 已发布的值保持不变。新增固定键从 k001 开始按顺序追加，废弃时保留原条目，避免复用。
export const STORAGE_KEYS = {
  settings: "settings",
  searchEngineSettings: "search-engine-settings",
  webBookmarks: "web-bookmarks",
  bookmarkUsage: "bookmark-usage",
  wallpapers: "wallpapers",
  failedSiteIcons: "site-icon:failed",
  dockSettings: "k001",
} as const;

export type StorageKey =
  | (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS]
  | `wallhaven.${string}.${string}.page-count`;
