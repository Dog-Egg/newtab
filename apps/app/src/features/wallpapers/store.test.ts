import { webStorage } from "@project/storage/adapters";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pickPopularWallpaper } from "./gallery/api";
import { preloadWallpaper } from "./preload-wallpaper";
import { DEFAULT_OVERLAY_OPACITY, type StoredWallpaper } from "./schema";
import { canNavigateHistory, createWallpapersStore } from "./store";
import { createTestLockManager } from "./test-lock-manager";

const storage = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
}));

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
  vi.stubGlobal("__PLATFORM__", "extension");
  vi.spyOn(Date, "now").mockReturnValue(now);
  locks = createTestLockManager();
  vi.stubGlobal("navigator", { locks });
  stored = {
    url: firstUrl,
    overlayOpacity: DEFAULT_OVERLAY_OPACITY,
    autoSwitch: { intervalMs, nextSwitchAt: now },
  };
  const area = webStorage("localStorage");
  vi.spyOn(area, "read").mockImplementation(storage.read);
  vi.spyOn(area, "write").mockImplementation(storage.write);
  storage.read.mockImplementation(async () => ({ wallpapers: stored }));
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

it("restarts the plan after manual random and syncs without writing back", async () => {
  const first = createWallpapersStore(stored);
  const second = createWallpapersStore(stored);
  await first.getState().applyRandomImage();
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now + intervalMs);
  await first.getState().syncWallpaper(stored);
  await second.getState().syncWallpaper(stored);
  expect(first.getState().history).toEqual({
    urls: [firstUrl, nextUrl],
    index: 1,
  });
  expect(second.getState().wallpaper.url).toBe(nextUrl);
  expect(second.getState().history).toEqual({ urls: [firstUrl], index: 0 });
  expect(canNavigateHistory(second.getState(), -1)).toBe(true);
  expect(storage.write).toHaveBeenCalledOnce();
  vi.mocked(Date.now).mockReturnValue(now + 1000);
  first.getState().navigateHistory(-1);
  await vi.waitFor(() => expect(stored.url).toBe(firstUrl));
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now + intervalMs + 1000);
});

it("returns to the local selection before stepping back through history", async () => {
  const tab = createWallpapersStore(stored);
  await tab.getState().applyRandomImage();
  stored = { ...stored, url: manualUrl };
  await tab.getState().syncWallpaper(stored);
  expect(tab.getState().wallpaper.url).toBe(manualUrl);

  tab.getState().navigateHistory(-1);
  await vi.waitFor(() => expect(stored.url).toBe(nextUrl));
  expect(tab.getState().history).toEqual({
    urls: [firstUrl, nextUrl],
    index: 1,
  });
  expect(canNavigateHistory(tab.getState(), 1)).toBe(false);

  tab.getState().navigateHistory(-1);
  await vi.waitFor(() => expect(stored.url).toBe(firstUrl));
  expect(canNavigateHistory(tab.getState(), -1)).toBe(false);
});

it("preserves forward navigation when an external image arrives mid-load", async () => {
  const tab = createWallpapersStore(stored);
  await tab.getState().applyRandomImage();
  tab.getState().navigateHistory(-1);
  await vi.waitFor(() => expect(stored.url).toBe(firstUrl));
  let finish!: (loaded: boolean) => void;
  vi.mocked(preloadWallpaper).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  tab.getState().navigateHistory(1);
  await tab.getState().syncWallpaper({ ...stored, url: manualUrl });
  expect(tab.getState().history).toEqual({
    urls: [firstUrl, nextUrl],
    index: 0,
  });
  finish(true);
  await vi.waitFor(() => expect(stored.url).toBe(nextUrl));
  expect(tab.getState().history).toEqual({
    urls: [firstUrl, nextUrl],
    index: 1,
  });
  expect(tab.getState().wallpaper.url).toBe(nextUrl);
});

it("keeps the visible wallpaper and history when a synced URL fails", async () => {
  const tab = createWallpapersStore(stored);
  vi.mocked(preloadWallpaper).mockResolvedValue(false);
  await tab.getState().syncWallpaper({ ...stored, url: nextUrl });
  expect(tab.getState().wallpaper.url).toBe(firstUrl);
  expect(tab.getState().history.urls).toEqual([firstUrl]);
  expect(storage.write).not.toHaveBeenCalled();
});

it("ignores a slow synced image after a successful manual change", async () => {
  const tab = createWallpapersStore(stored);
  let finish!: (loaded: boolean) => void;
  vi.mocked(preloadWallpaper).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const sync = tab.getState().syncWallpaper({ ...stored, url: nextUrl });
  tab.getState().applyImage(manualUrl, "custom");
  await vi.waitFor(() => expect(stored.url).toBe(manualUrl));
  finish(true);
  await sync;
  expect(tab.getState().wallpaper.url).toBe(manualUrl);
});

it("propagates the original storage error from wallpaper actions", async () => {
  const error = new Error("storage unavailable");
  storage.write.mockRejectedValue(error);
  const tab = createWallpapersStore(stored);
  const actions = tab.getState();
  await expect(actions.setOverlayOpacity(0.6)).rejects.toBe(error);
  await expect(actions.setAutoSwitchInterval(undefined)).rejects.toBe(error);
  await expect(actions.applyImage(manualUrl, "custom")).rejects.toBe(error);
  await expect(actions.navigateHistory(-1)).rejects.toBe(error);
  await expect(actions.applyRandomImage()).rejects.toBe(error);
  expect(tab.getState().imageApplication).toBeNull();
});

it("reports the random request failure and rethrows the original error", async () => {
  const error = new Error("offline");
  vi.mocked(pickPopularWallpaper).mockRejectedValue(error);
  const tab = createWallpapersStore(stored);
  await expect(tab.getState().applyRandomImage()).rejects.toBe(error);
  expect(tab.getState().imageApplication).toEqual({
    input: "random",
    status: "error",
  });
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now);
});

it("does not reschedule when editing the overlay", async () => {
  const tab = createWallpapersStore(stored);
  await Promise.all([
    tab.getState().setOverlayOpacity(0.6),
    tab.getState().setOverlayOpacity(0.7),
  ]);
  expect(storage.write).toHaveBeenCalledOnce();
  expect(stored.overlayOpacity).toBe(0.7);
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now);
});
