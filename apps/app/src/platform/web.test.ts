import { afterEach, expect, it, vi } from "vitest";
import {
  getAvailableSearchEngines,
  submitSearch,
} from "../features/search/search-engine-utils";
import { usageStorage } from "../bookmarks/bookmark-usage";
import { searchStorage } from "../features/search/storage";

vi.mock("../i18n", () => ({
  default: {
    on: vi.fn(),
    off: vi.fn(),
    addResourceBundle: vi.fn(),
    getFixedT: () => (key: string) => key,
    language: "en",
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("provides Google as the web fallback search provider", async () => {
  const open = vi.fn();
  const getItem = vi.fn();
  vi.stubGlobal("window", {
    location: { search: "" },
    open,
    sessionStorage: { getItem },
  });
  const { platform } = await import("./web");
  await submitSearch(
    getAvailableSearchEngines({}, false)[0],
    "中文 & test?#",
    platform.search,
  );
  expect(open).toHaveBeenCalledExactlyOnceWith(
    `https://www.google.com/search?q=${encodeURIComponent("中文 & test?#")}`,
    "_parent",
    "noreferrer",
  );
  expect(getItem).not.toHaveBeenCalled();
});

it("restores engine preferences, searches with the selected engine and saves edits", async () => {
  const custom = {
    id: "custom",
    name: "Custom",
    urlFormat: "https://example.com/?q=%s",
  };
  const settings = {
    selectedEngineId: "custom",
    hiddenDefaultEngineIds: ["bing"],
    customEngines: [custom],
  };
  const values = new Map([
    ["search-engine-settings", JSON.stringify(settings)],
  ]);
  const open = vi.fn();
  vi.stubGlobal("window", {
    location: { search: "" },
    open,
    sessionStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  const { platform } = await import("./web");
  const restored = await searchStorage.get();
  expect(restored).toEqual(settings);
  const engines = getAvailableSearchEngines(restored, false);
  expect(engines.map((engine) => engine.id)).toEqual(["google", "custom"]);
  await submitSearch(
    engines.find((engine) => engine.id === restored.selectedEngineId)!,
    "中文 & test",
    platform.search,
  );
  expect(open).toHaveBeenCalledExactlyOnceWith(
    `https://example.com/?q=${encodeURIComponent("中文 & test")}`,
    "_parent",
    "noreferrer",
  );
  await searchStorage.set({
    ...restored,
    selectedEngineId: "google",
  });
  expect((await searchStorage.get()).selectedEngineId).toBe("google");
});

it("returns saved Web bookmark positions and preserves the tree when an edit fails", async () => {
  const item = {
    type: "item",
    id: "a",
    title: "A",
    url: "https://example.com/",
  };
  const tree = [
    {
      type: "folder",
      id: "root",
      title: "Root",
      children: [
        item,
        { type: "folder", id: "dest", title: "Dest", children: [] },
      ],
    },
  ];
  const values = new Map([["web-bookmarks", JSON.stringify(tree)]]);
  const setItem = vi.fn((key: string, value: string) => values.set(key, value));
  vi.stubGlobal("window", {
    location: { search: "" },
    sessionStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem,
    },
  });
  const {
    platform: { bookmarks },
  } = await import("./web");
  await expect(bookmarks.update("missing", { title: "B" })).rejects.toThrow();
  await expect(
    bookmarks.move("a", { parentId: "missing", index: 0 }),
  ).rejects.toThrow();
  await expect(
    bookmarks.move("root", { parentId: "dest", index: 0 }),
  ).rejects.toThrow();
  expect(setItem).not.toHaveBeenCalled();
  await expect(bookmarks.read()).resolves.toEqual(tree);
  const moved = await bookmarks.move("a", { parentId: "dest", index: 7 });
  expect(moved).toEqual({ ...item, parentId: "dest", index: 0 });
  const updated = await bookmarks.update("a", { title: "B" });
  expect(updated).toEqual({ ...moved, title: "B" });
  await expect(bookmarks.read()).resolves.toMatchObject([
    { children: [{ id: "dest", children: [updated] }] },
  ]);
});

it("keeps Web bookmarks in session storage and usage in local storage", async () => {
  const bookmark = {
    type: "item",
    id: "saved",
    title: "Saved",
    url: "https://example.com/",
  };
  const tree = [
    { type: "folder", id: "root", title: "Root", children: [bookmark] },
  ];
  const sessionValues = new Map([["web-bookmarks", JSON.stringify(tree)]]);
  const localValues = new Map<string, string>();
  const createStorage = (values: Map<string, string>) => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.stubGlobal("window", {
    location: { search: "" },
    sessionStorage: createStorage(sessionValues),
    localStorage: createStorage(localValues),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  const { platform } = await import("./web");
  const onChange = vi.fn();
  const unsubscribe = platform.bookmarks.subscribe(onChange);
  try {
    await expect(platform.bookmarks.read()).resolves.toEqual(tree);
    await platform.bookmarkUsage.record(bookmark.id);
    expect(JSON.parse(localValues.get("bookmark-usage")!)).toMatchObject({
      version: 1,
      entries: { saved: { score: 1 } },
    });

    await Promise.all([
      platform.bookmarks.update(bookmark.id, { title: "Edited" }),
      platform.bookmarks.update(bookmark.id, { url: "https://new.example/" }),
    ]);
    expect(await platform.bookmarks.read()).toMatchObject([
      { children: [{ title: "Edited", url: "https://new.example/" }] },
    ]);
    onChange.mockClear();
    await platform.bookmarks.remove(bookmark.id);
    expect(JSON.parse(sessionValues.get("web-bookmarks")!)).toEqual([
      { ...tree[0], children: [] },
    ]);
    expect(onChange).toHaveBeenCalledOnce();
    await expect(usageStorage.get()).resolves.toEqual({
      version: 1,
      entries: {},
    });
  } finally {
    unsubscribe();
  }
});
