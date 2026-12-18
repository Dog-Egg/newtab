// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { settingsStorage } from "../features/settings/storage";
import { webStorage } from "./web-storage";

it("reads the current setting when an older storage event arrives", () => {
  const key = "settings";
  const current = { nodeScale: 1.1 };
  const onChange = vi.fn();
  const unsubscribe = webStorage.subscribe(settingsStorage, onChange);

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
  const persistent = {
    ...settingsStorage,
    storage: { ...settingsStorage.storage, web: "localStorage" as const },
  };
  const stopSession = webStorage.subscribe(settingsStorage, session);
  const stopLocal = webStorage.subscribe(persistent, local);
  try {
    expect(
      listener.mock.calls.filter(([name]) => name === "storage"),
    ).toHaveLength(1);
    await webStorage.write(settingsStorage, { nodeScale: 1.1 });
    expect(session).toHaveBeenCalledExactlyOnceWith({ nodeScale: 1.1 });
    expect(local).not.toHaveBeenCalled();
    window.dispatchEvent(
      new StorageEvent("storage", { key: null, storageArea: localStorage }),
    );
    expect(local).toHaveBeenCalledExactlyOnceWith(
      settingsStorage.schema.parse(undefined),
    );
    expect(session).toHaveBeenCalledOnce();
  } finally {
    stopSession();
    stopLocal();
    listener.mockRestore();
    sessionStorage.removeItem("settings");
  }
});
