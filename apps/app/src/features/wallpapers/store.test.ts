import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pickPopularWallpaper } from "./gallery/api";
import { preloadWallpaper } from "./preload-wallpaper";
import { DEFAULT_OVERLAY_OPACITY, type StoredWallpaper } from "./schema";
import { createWallpapersStore } from "./store";
import { createTestLockManager } from "./test-lock-manager";

const storage = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));

vi.mock("@platform", () => ({ platform: { storage } }));
vi.mock("./gallery/api", () => ({ pickPopularWallpaper: vi.fn() }));
vi.mock("./preload-wallpaper", () => ({
  DEFAULT_WALLPAPER_URL: "https://example.com/default.jpg",
  preloadWallpaper: vi.fn(),
}));

const firstUrl = "https://example.com/first.jpg";
const nextUrl = "https://example.com/next.jpg";
const manualUrl = "https://example.com/manual.jpg";
const intervalMs = 60 * 60 * 1000;
const now = 2 * intervalMs;
let stored: StoredWallpaper;
let locks: ReturnType<typeof createTestLockManager>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(now);
  locks = createTestLockManager();
  vi.stubGlobal("navigator", { locks });
  stored = {
    url: firstUrl,
    overlayOpacity: DEFAULT_OVERLAY_OPACITY,
    autoSwitch: { intervalMs, nextSwitchAt: now },
  };
  storage.read.mockImplementation(async () => stored);
  storage.write.mockImplementation(async (_key, value: StoredWallpaper) => {
    stored = value;
  });
  vi.mocked(pickPopularWallpaper).mockResolvedValue(nextUrl);
  vi.mocked(preloadWallpaper).mockResolvedValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("checks once per page, saves the automatic result for the next page, and skips concurrent random requests", async () => {
  const firstTab = createWallpapersStore(stored);
  const secondTab = createWallpapersStore(stored);
  let finishLoad!: (loaded: boolean) => void;
  vi.mocked(preloadWallpaper).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishLoad = resolve;
      }),
  );

  const auto = firstTab.getState().checkAutoSwitchOnOpen();
  await vi.waitFor(() => expect(preloadWallpaper).toHaveBeenCalledOnce());
  await secondTab.getState().applyRandomImage();
  await secondTab.getState().checkAutoSwitchOnOpen();
  expect(pickPopularWallpaper).toHaveBeenCalledOnce();
  expect(firstTab.getState().isAutoSwitching).toBe(true);
  expect(secondTab.getState().isAutoSwitching).toBe(false);
  expect(firstTab.getState().imageApplication).toBeNull();
  expect(secondTab.getState().imageApplication).toBeNull();

  finishLoad(true);
  await auto;
  expect(firstTab.getState().isAutoSwitching).toBe(false);
  expect(stored).toMatchObject({
    url: nextUrl,
    autoSwitch: { intervalMs, nextSwitchAt: now + intervalMs },
  });
  expect(firstTab.getState().wallpaper.url).toBe(firstUrl);
  expect(secondTab.getState().wallpaper.url).toBe(firstUrl);

  const nextTab = createWallpapersStore(stored);
  expect(nextTab.getState().wallpaper.url).toBe(nextUrl);
  storage.read.mockClear();
  await nextTab.getState().checkAutoSwitchOnOpen();
  expect(storage.read).not.toHaveBeenCalled();
  vi.mocked(Date.now).mockReturnValue(now + intervalMs);
  await firstTab.getState().checkAutoSwitchOnOpen();
  expect(pickPopularWallpaper).toHaveBeenCalledOnce();
});

it("restarts the plan after manual random and keeps the other page's image", async () => {
  const firstTab = createWallpapersStore(stored);
  const secondTab = createWallpapersStore(stored);
  await firstTab.getState().applyRandomImage();
  await secondTab.getState().checkAutoSwitchOnOpen();

  expect(pickPopularWallpaper).toHaveBeenCalledOnce();
  expect(firstTab.getState().wallpaper.url).toBe(nextUrl);
  expect(secondTab.getState().wallpaper.url).toBe(firstUrl);
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now + intervalMs);
});

it("restarts the plan after automatic failure and preserves it after manual failure", async () => {
  vi.mocked(pickPopularWallpaper).mockRejectedValue(new Error("offline"));
  const tab = createWallpapersStore(stored);
  await tab.getState().applyRandomImage();
  expect(tab.getState().imageApplication).toEqual({
    input: "random",
    status: "error",
  });
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now);

  await tab.getState().checkAutoSwitchOnOpen();
  expect(stored.url).toBe(firstUrl);
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now + intervalMs);
});

it("merges overlay edits from an old page with the latest saved URL and schedule", async () => {
  const tab = createWallpapersStore(stored);
  await tab.getState().checkAutoSwitchOnOpen();
  tab.getState().setOverlayOpacity(0.6);
  tab.getState().setOverlayOpacity(0.7);
  await locks.request("wallpapers", () =>
    expect(stored).toEqual({
      url: nextUrl,
      overlayOpacity: 0.7,
      autoSwitch: { intervalMs, nextSwitchAt: now + intervalMs },
    }),
  );
  expect(tab.getState().wallpaper).toEqual({
    url: firstUrl,
    overlayOpacity: 0.7,
  });

  tab.getState().applyImage(manualUrl, "custom");
  await vi.waitFor(() => expect(stored.url).toBe(manualUrl));
  expect(tab.getState().wallpaper.url).toBe(manualUrl);
});

it("discards an automatic result when the interval is switched off during loading", async () => {
  const tab = createWallpapersStore(stored);
  let finishLoad!: (loaded: boolean) => void;
  vi.mocked(preloadWallpaper).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishLoad = resolve;
      }),
  );

  const auto = tab.getState().checkAutoSwitchOnOpen();
  await vi.waitFor(() => expect(preloadWallpaper).toHaveBeenCalledOnce());
  await tab.getState().setAutoSwitchInterval(undefined);
  finishLoad(true);
  await auto;

  expect(stored).toEqual({
    url: firstUrl,
    overlayOpacity: DEFAULT_OVERLAY_OPACITY,
  });
});
