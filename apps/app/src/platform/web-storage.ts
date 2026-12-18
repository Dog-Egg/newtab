import type { StorageKey } from "../storage/keys";
import { createStorage, logStorage, shareEvent } from "../storage/storage";

const changes = shareEvent<Pick<StorageEvent, "key" | "storageArea">>(
  (emit) => {
    window.addEventListener("storage", emit);
    return () => window.removeEventListener("storage", emit);
  },
);

function createWebStorage(area: "localStorage" | "sessionStorage") {
  function read(key: StorageKey): unknown {
    logStorage(area, "getItem", key);
    const saved = window[area].getItem(key);
    if (saved === null) return undefined;
    try {
      return JSON.parse(saved);
    } catch {
      return saved;
    }
  }
  return {
    read,
    write(key: StorageKey, value: unknown) {
      const storageArea = window[area];
      const saved = JSON.stringify(value);
      logStorage(area, "setItem", key);
      storageArea.setItem(key, saved);
      // Browsers only dispatch storage events to other documents.
      changes.emit({ storageArea, key });
    },
    subscribe(key: StorageKey, notify: () => void) {
      return changes.subscribe((event) => {
        if (
          (event.key === key || event.key === null) &&
          event.storageArea === window[area]
        )
          notify();
      });
    },
  };
}

export const webSessionStorage = createWebStorage("sessionStorage");
export const webLocalStorage = createWebStorage("localStorage");
const areas = {
  localStorage: webLocalStorage,
  sessionStorage: webSessionStorage,
};

export const webStorage = createStorage("web", {
  get: async (area, keys) =>
    Object.fromEntries(keys.map((key) => [key, areas[area].read(key)])),
  set: async (area, key, value) => areas[area].write(key, value),
  // A delayed event may already have been superseded by a newer write.
  subscribe: (area, key, notify) =>
    areas[area].subscribe(key, () => notify(areas[area].read(key))),
});
