import { expect, it } from "vitest";
import { STORAGE_KEYS } from "./keys";

const legacyKeys = {
  settings: "settings",
  searchEngineSettings: "search-engine-settings",
  webBookmarks: "web-bookmarks",
  bookmarkUsage: "bookmark-usage",
  wallpapers: "wallpapers",
  failedSiteIcons: "site-icon:failed",
};

it("preserves existing storage keys and keeps all values unique", () => {
  expect(STORAGE_KEYS).toMatchObject(legacyKeys);
  const values = Object.values(STORAGE_KEYS);
  expect(new Set(values).size).toBe(values.length);
});

it("numbers new storage keys consecutively from k001", () => {
  const legacyNames = new Set(Object.keys(legacyKeys));
  const keys = Object.entries(STORAGE_KEYS).filter(
    ([name]) => !legacyNames.has(name),
  );
  keys.forEach(([, value], index) => {
    expect(value).toBe(`k${String(index + 1).padStart(3, "0")}`);
  });
});
