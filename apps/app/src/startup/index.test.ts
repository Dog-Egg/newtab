// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal("alert", vi.fn());
});

afterEach(() => {
  vi.doUnmock("@platform");
  vi.resetModules();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
});

function extension(get: () => Promise<Record<string, unknown>>) {
  vi.stubGlobal("__PLATFORM__", "extension");
  vi.doMock("@platform", () => import("../platform/extension"));
  const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
  const onChanged = event();
  const storage = { get: vi.fn(get), set: vi.fn(), onChanged };
  const getTree = vi.fn((callback) =>
    callback([{ id: "a", title: "Link", url: "https://example.com" }]),
  );
  const sendMessage = vi.fn();
  vi.stubGlobal("chrome", {
    i18n: { getUILanguage: () => "en" },
    storage: { local: storage },
    runtime: { sendMessage },
    bookmarks: {
      getTree,
      onCreated: event(),
      onRemoved: event(),
      onMoved: event(),
      onChanged: event(),
      onChildrenReordered: event(),
      onImportEnded: event(),
    },
  });
  return { storage, getTree, onChanged, sendMessage };
}

it("starts both reads together, applies in-flight changes and never requests usage from background", async () => {
  let resolve!: (value: Record<string, unknown>) => void;
  const api = extension(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { initializeApp } = await import("./index");
  const { useBookmarksStore } = await import("../bookmarks/store");
  const { useDockStore } = await import("../features/dock/store");
  const { useSearchSettingsStore } =
    await import("../features/search/use-search-engine-settings");
  const { useWallpapersStore } = await import("../features/wallpapers/store");
  const start = initializeApp();
  expect(api.onChanged.addListener).toHaveBeenCalledOnce();
  expect(api.getTree).toHaveBeenCalledOnce();
  expect(api.storage.get).toHaveBeenCalledOnce();
  const change = api.onChanged.addListener.mock.calls[0][0];
  change({ k001: { newValue: { mode: "recent" } } }, "local");
  const entry = { score: 1, lastUpdated: 1 };
  resolve({
    k001: { mode: "off" },
    settings: { locale: "zh-CN", nodeScale: "invalid" },
    "bookmark-usage": { version: 1, entries: { a: entry, deleted: entry } },
    "search-engine-settings": { selectedEngineId: "bing" },
    wallpapers: { overlayOpacity: 0.5 },
  });
  const dispose = await start;
  expect(window.alert).not.toHaveBeenCalled();
  change({ wallpapers: { newValue: { overlayOpacity: 0.7 } } }, "local");
  expect(document.documentElement.lang).toBe("zh-CN");
  expect(useBookmarksStore.getState().usage.entries).toEqual({ a: entry });
  expect(useDockStore.getState().mode).toBe("recent");
  expect(useSearchSettingsStore.getState().selectedEngineId).toBe("bing");
  expect(useWallpapersStore.getState().wallpaper.overlayOpacity).toBe(0.7);
  change(
    { k001: { newValue: { mode: "invalid" } }, "search-engine-settings": {} },
    "local",
  );
  expect(useDockStore.getState().mode).toBe("frequent");
  expect(useSearchSettingsStore.getState()).toEqual({});
  expect(api.getTree).toHaveBeenCalledOnce();
  expect(api.storage.get).toHaveBeenCalledExactlyOnceWith([
    "settings",
    "k001",
    "search-engine-settings",
    "wallpapers",
    "bookmark-usage",
  ]);
  expect(api.sendMessage).not.toHaveBeenCalled();
  expect(api.storage.set).not.toHaveBeenCalled();
  dispose();
  expect(api.onChanged.removeListener).toHaveBeenCalledExactlyOnceWith(change);
});

it("keeps bookmarks available when preferences are unavailable without persisting defaults", async () => {
  const api = extension(async () => {
    throw new Error("unavailable");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { initializeApp } = await import("./index");
  const { useBookmarksStore } = await import("../bookmarks/store");
  const dispose = await initializeApp();
  expect(useBookmarksStore.getState().bookmarks).toHaveLength(1);
  expect(api.storage.set).not.toHaveBeenCalled();
  expect(window.alert).toHaveBeenCalledExactlyOnceWith(
    "Could not load some settings. Using defaults.",
  );
  dispose();
});

it("reads Web bookmarks only once after applying the saved language", async () => {
  vi.doMock("@platform", () => import("../platform/web"));
  sessionStorage.setItem("settings", JSON.stringify({ locale: "zh-CN" }));
  const get = vi.spyOn(Storage.prototype, "getItem");
  const { initializeApp } = await import("./index");
  const dispose = await initializeApp();
  expect(document.documentElement.lang).toBe("zh-CN");
  expect(window.alert).not.toHaveBeenCalled();
  expect(
    get.mock.calls.filter(([key]) => key === "web-bookmarks"),
  ).toHaveLength(1);
  expect(
    get.mock.calls.filter(([key]) => key === "bookmark-usage"),
  ).toHaveLength(1);
  dispose();
});
