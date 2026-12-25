import type { StorageAdapter } from "./storage.ts";
export { defineStorage, type StorageAdapter } from "./storage.ts";

function logStorage(area: string, operation: string, keys: string | string[]) {
  const dev = (import.meta as ImportMeta & { env?: { DEV: boolean } }).env?.DEV;
  if (dev) console.log(`[storage] ${area}.${operation}`, keys);
}

function readKeys(keys: string[], read: (key: string) => unknown) {
  return Object.fromEntries(keys.map((key) => [key, read(key)]));
}

// 首次订阅时连接原生事件源，最后一次取消时断开。
function share<T>(connect?: (emit: (event: T) => void) => () => void) {
  const listeners = new Set<(event: T) => void>();
  let disconnect: (() => void) | undefined;
  function emit(event: T) {
    for (const listener of [...listeners]) {
      if (!listeners.has(listener)) continue;
      try {
        listener(event);
      } catch (error) {
        // 订阅回调失败不能使已成功的写入失败或阻止其他订阅者。
        if (typeof reportError === "function") reportError(error);
        else console.error(error);
      }
    }
  }
  function subscribe(listener: (event: T) => void) {
    disconnect ??= connect?.(emit);
    const entry = (event: T) => listener(event);
    listeners.add(entry);
    return () => {
      if (!listeners.delete(entry) || listeners.size) return;
      disconnect?.();
      disconnect = undefined;
    };
  }
  return { emit, subscribe };
}

export function memoryStorage(): StorageAdapter {
  const values = new Map<string, unknown>();
  const changes = share<string>();
  const read = (key: string) => structuredClone(values.get(key));
  return {
    area: "memory:" + crypto.randomUUID(),
    read: async (keys) => readKeys(keys, read),
    async write(key, value) {
      values.set(key, structuredClone(value));
      changes.emit(key);
    },
    subscribe: (notify) =>
      changes.subscribe((key) => notify({ keys: [key], read })),
  };
}

const webChanges = share<Pick<StorageEvent, "key" | "storageArea">>((emit) => {
  window.addEventListener("storage", emit);
  return () => window.removeEventListener("storage", emit);
});

export type WebArea = "localStorage" | "sessionStorage";
const webAdapters = new Map<WebArea, StorageAdapter>();

export function webStorage(area: WebArea): StorageAdapter {
  if (area !== "localStorage" && area !== "sessionStorage")
    throw new Error(`Unknown storage area: web.${area}`);
  const existing = webAdapters.get(area);
  if (existing) return existing;
  function read(key: string) {
    logStorage(area, "getItem", key);
    const raw = window[area].getItem(key);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  const adapter: StorageAdapter = {
    area,
    read: async (keys) => readKeys(keys, read),
    async write(key, value) {
      const storageArea = window[area];
      logStorage(area, "setItem", key);
      storageArea.setItem(key, JSON.stringify(value));
      // 原生 storage 事件只发给其他文档。
      webChanges.emit({ storageArea, key });
    },
    subscribe: (notify) =>
      webChanges.subscribe(({ storageArea, key }) => {
        // 延迟到达的事件可能已过时，读取当前值。
        if (storageArea === window[area])
          notify({ keys: key === null ? null : [key], read });
      }),
  };
  webAdapters.set(area, adapter);
  return adapter;
}

type ChromeChanges = Record<string, { newValue?: unknown }>;
type ChangeListener = (changes: ChromeChanges) => void;

export type ChromeAreaName = "local" | "sync" | "session";
export interface ChromeArea {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
  onChanged: {
    addListener(listener: ChangeListener): void;
    removeListener(listener: ChangeListener): void;
  };
}

const chromeAdapters = new WeakMap<ChromeArea, StorageAdapter>();
type ChromeStorage = Partial<Record<ChromeAreaName, ChromeArea>>;

export function chromeStorage(
  area: ChromeAreaName,
  api = (globalThis as { chrome?: { storage?: ChromeStorage } }).chrome
    ?.storage,
): StorageAdapter {
  if (area !== "local" && area !== "sync" && area !== "session")
    throw new Error(`Unknown storage area: extension.${area}`);
  const storage = api?.[area];
  if (!storage) throw new Error(`chrome.storage.${area} is unavailable`);
  const existing = chromeAdapters.get(storage);
  if (existing) return existing;
  const changes = share<ChromeChanges>((emit) => {
    storage.onChanged.addListener(emit);
    return () => storage.onChanged.removeListener(emit);
  });
  const adapter: StorageAdapter = {
    area: "chrome.storage." + area,
    read(keys) {
      logStorage(area, "get", keys);
      return storage.get(keys);
    },
    write(key, value) {
      logStorage(area, "set", key);
      return storage.set({ [key]: value });
    },
    subscribe: (notify) =>
      changes.subscribe((batch) =>
        notify({
          keys: Object.keys(batch),
          read: (key) => batch[key]?.newValue,
        }),
      ),
  };
  chromeAdapters.set(storage, adapter);
  return adapter;
}
