import {
  createStorage,
  logStorage,
  shareEvent,
  type StorageItem,
} from "../storage/storage";

const changes = shareEvent<{
  area: string;
  items: Record<string, chrome.storage.StorageChange>;
}>((emit) => {
  const listener = (
    items: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => emit({ area, items });
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
});

// A single change batch should trigger at most one rebuild, even if multiple keys changed.
export function onChromeStorageChange(
  items: StorageItem[],
  notify: () => void,
) {
  return changes.subscribe((event) => {
    if (
      items.some(
        ({ storage, key }) =>
          storage.extension === event.area && event.items[key],
      )
    )
      notify();
  });
}

export const chromeStorage = createStorage("extension", {
  get(area, keys) {
    logStorage(area, "get", keys);
    return chrome.storage[area].get(keys);
  },
  set(area, key, value) {
    logStorage(area, "set", key);
    return chrome.storage[area].set({ [key]: value });
  },
  subscribe: (area, key, notify) =>
    changes.subscribe((event) => {
      if (event.area === area && event.items[key])
        notify(event.items[key].newValue);
    }),
});
