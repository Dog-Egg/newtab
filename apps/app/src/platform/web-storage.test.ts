// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { settingsStorage } from "../features/settings/storage";
import { wallpaperStorage } from "../features/wallpapers/storage";

it("reads the current setting when an older storage event arrives", () => {
  const key = "settings";
  const current = { nodeScale: 1.1 };
  const onChange = vi.fn();
  const unsubscribe = settingsStorage.subscribe(onChange);

  try {
    window.sessionStorage.setItem(key, JSON.stringify(current));
    window.dispatchEvent(
      new StorageEvent("storage", {
        key,
        newValue: JSON.stringify({ nodeScale: 0.9 }),
        storageArea: window.sessionStorage,
      }),
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith(current);
  } finally {
    unsubscribe();
    window.sessionStorage.removeItem(key);
  }
});

it("notifies same-window writes and handles clears only in the affected area", async () => {
  const listener = vi.spyOn(window, "addEventListener");
  const session = vi.fn();
  const local = vi.fn();
  const stopSession = settingsStorage.subscribe(session);
  const stopLocal = wallpaperStorage.subscribe(local);
  try {
    expect(
      listener.mock.calls.filter(([name]) => name === "storage"),
    ).toHaveLength(1);
    await settingsStorage.set({ nodeScale: 1.1 });
    expect(session).toHaveBeenCalledExactlyOnceWith({ nodeScale: 1.1 });
    expect(local).not.toHaveBeenCalled();
    window.dispatchEvent(
      new StorageEvent("storage", { key: null, storageArea: localStorage }),
    );
    expect(local).toHaveBeenCalledExactlyOnceWith(
      wallpaperStorage.parse(undefined),
    );
    expect(session).toHaveBeenCalledOnce();
  } finally {
    stopSession();
    stopLocal();
    listener.mockRestore();
    sessionStorage.removeItem("settings");
  }
});
