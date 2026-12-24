import { webStorage } from "@project/storage/adapters";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pickPopularWallpaper } from "../features/wallpapers/gallery/api";
import type { StoredWallpaper } from "../features/wallpapers/schema";
import { createTestLockManager } from "../features/wallpapers/test-lock-manager";
import { registerWallpaperSwitch } from "./wallpaper-switch";

const storage = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
}));

vi.mock("../features/wallpapers/gallery/api", () => ({
  pickPopularWallpaper: vi.fn(),
}));

const intervalMs = 3600000;
const now = 10 * intervalMs;
const url = "https://example.com/first.jpg";
const next = "https://example.com/next.jpg";
let stored: StoredWallpaper;
const changed = vi.fn();
function change(
  oldValue: Partial<StoredWallpaper>,
  newValue: Partial<StoredWallpaper>,
) {
  changed.mock.calls[0][0]({ wallpapers: { oldValue, newValue } }, "local");
}
const startup = vi.fn();
const alarm = vi.fn();
const create = vi.fn();
const clear = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(now);
  vi.stubGlobal("navigator", { locks: createTestLockManager() });
  vi.stubGlobal("chrome", {
    storage: { onChanged: { addListener: changed } },
    runtime: {
      onStartup: { addListener: startup },
      onInstalled: { addListener: vi.fn() },
    },
    alarms: { onAlarm: { addListener: alarm }, create, clear },
  });
  stored = {
    url,
    overlayOpacity: 0.5,
    autoSwitch: { intervalMs, nextSwitchAt: 0 },
  };
  const area = webStorage("localStorage");
  vi.spyOn(area, "read").mockImplementation(storage.read);
  vi.spyOn(area, "write").mockImplementation(storage.write);
  storage.read.mockImplementation(async () => ({ wallpapers: stored }));
  storage.write.mockImplementation(async (_, value) => {
    const previous = stored;
    stored = value;
    change(previous, stored);
  });
  vi.mocked(pickPopularWallpaper).mockResolvedValue(next);
  registerWallpaperSwitch();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("restores the deadline, replaces it on edits and clears it when disabled", async () => {
  stored.autoSwitch = { intervalMs, nextSwitchAt: now + 1000 };
  await startup.mock.calls[0][0]();
  expect(create).toHaveBeenCalledWith("wallpaper-switch", {
    when: now + 1000,
    periodInMinutes: 60,
  });
  const edited = { autoSwitch: { intervalMs, nextSwitchAt: now + intervalMs } };
  change(stored, edited);
  expect(create).toHaveBeenLastCalledWith("wallpaper-switch", {
    when: now + intervalMs,
    periodInMinutes: 60,
  });
  change(edited, {});
  expect(clear).toHaveBeenCalledWith("wallpaper-switch");
  expect(pickPopularWallpaper).not.toHaveBeenCalled();
});

it("ignores overlay and URL changes with an unchanged schedule", () => {
  change(stored, { ...stored, overlayOpacity: 0.7 });
  change(stored, { ...stored, url: next });
  change({ overlayOpacity: 0.4 }, { overlayOpacity: 0.6 });
  expect(create).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
});

it.each(["read", "write"] as const)(
  "keeps the periodic alarm after a storage %s failure",
  async (operation) => {
    stored.autoSwitch = { intervalMs, nextSwitchAt: now + intervalMs };
    await startup.mock.calls[0][0]();
    expect(create).toHaveBeenCalledWith("wallpaper-switch", {
      when: now + intervalMs,
      periodInMinutes: 60,
    });
    vi.mocked(Date.now).mockReturnValue(now + intervalMs);
    const error = new Error("unavailable");
    storage[operation].mockRejectedValueOnce(error);
    await expect(
      alarm.mock.calls[0][0]({ name: "wallpaper-switch" }),
    ).rejects.toBe(error);
    expect(clear).not.toHaveBeenCalled();
    expect(pickPopularWallpaper).not.toHaveBeenCalled();
    vi.mocked(Date.now).mockReturnValue(now + 2 * intervalMs);
    await alarm.mock.calls[0][0]({ name: "wallpaper-switch" });
    expect(stored.url).toBe(next);
  },
);

it("handles overlapping startup and alarm events only once, without loading images", async () => {
  alarm.mock.calls[0][0]({ name: "wallpaper-switch" });
  await startup.mock.calls[0][0]();
  await vi.waitFor(() => expect(stored.url).toBe(next));
  expect(pickPopularWallpaper).toHaveBeenCalledOnce();
  expect(stored.autoSwitch?.nextSwitchAt).toBe(now + intervalMs);
});

it("keeps the next alarm after a failed query", async () => {
  const error = new Error("offline");
  vi.mocked(pickPopularWallpaper).mockRejectedValue(error);
  await expect(startup.mock.calls[0][0]()).rejects.toBe(error);
  expect(stored.url).toBe(url);
  expect(create).toHaveBeenCalledWith("wallpaper-switch", {
    when: now + intervalMs,
    periodInMinutes: 60,
  });
});

it.each(["manual", "disable", "interval"])(
  "discards stale results after %s",
  async (action) => {
    vi.mocked(pickPopularWallpaper).mockImplementation(async () => {
      if (action === "manual")
        stored = { ...stored, url: "https://example.com/manual.jpg" };
      if (action === "disable") stored = { ...stored, autoSwitch: undefined };
      if (action === "interval")
        stored = {
          ...stored,
          autoSwitch: {
            intervalMs: 2 * intervalMs,
            nextSwitchAt: now + 2 * intervalMs,
          },
        };
      return next;
    });
    await startup.mock.calls[0][0]();
    expect(stored.url).not.toBe(next);
    expect(storage.write).toHaveBeenCalledOnce();
  },
);
