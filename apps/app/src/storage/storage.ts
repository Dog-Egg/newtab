import type { StorageKey } from "./keys";

export type StorageItem<T = unknown> = {
  key: StorageKey;
  storage: {
    extension: "local" | "sync";
    web: "localStorage" | "sessionStorage";
  };
  schema: { parse(value: unknown): T };
};

type Items = Record<string, StorageItem>;
type Snapshot<D extends Items> = {
  [K in keyof D]: ReturnType<D[K]["schema"]["parse"]>;
};
type Values = Record<string, unknown>;
type Listener<T> = (event: T) => void;

export function logStorage(
  area: StorageItem["storage"][keyof StorageItem["storage"]],
  operation: "get" | "set" | "getItem" | "setItem",
  keys: StorageKey | StorageKey[],
) {
  if (import.meta.env.DEV) console.log(`[storage] ${area}.${operation}`, keys);
}

// One native listener per event source, independent of the number of subscribers.
export function shareEvent<T>(listen: (emit: Listener<T>) => () => void) {
  const listeners = new Set<Listener<T>>();
  let stop: (() => void) | undefined;
  function emit(event: T) {
    for (const listener of listeners) listener(event);
  }
  function subscribe(listener: Listener<T>) {
    stop ??= listen(emit);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        stop?.();
        stop = undefined;
      }
    };
  }
  return { subscribe, emit };
}

export function createStorage<P extends keyof StorageItem["storage"]>(
  platform: P,
  adapter: {
    get(area: StorageItem["storage"][P], keys: StorageKey[]): Promise<Values>;
    set(
      area: StorageItem["storage"][P],
      key: StorageKey,
      value: unknown,
    ): Promise<void>;
    subscribe(
      area: StorageItem["storage"][P],
      key: StorageKey,
      notify: Listener<unknown>,
    ): () => void;
  },
) {
  async function readMany<D extends Items>(
    items: D,
    onError?: Listener<unknown>,
  ): Promise<Snapshot<D>> {
    const groups = new Map<StorageItem["storage"][P], Set<StorageKey>>();
    for (const { storage, key } of Object.values(items)) {
      const area = storage[platform];
      const keys = groups.get(area) ?? new Set<StorageKey>();
      keys.add(key);
      groups.set(area, keys);
    }
    const values = new Map<StorageItem["storage"][P], Values>();
    await Promise.all(
      Array.from(groups, async ([area, keys]) => {
        try {
          values.set(area, await adapter.get(area, [...keys]));
        } catch (error) {
          if (!onError) throw error;
          onError(error);
        }
      }),
    );
    return Object.fromEntries(
      Object.entries(items).map(([name, item]) => [
        name,
        item.schema.parse(values.get(item.storage[platform])?.[item.key]),
      ]),
    ) as Snapshot<D>;
  }

  return {
    platform,
    readMany,
    async read<T>(item: StorageItem<T>): Promise<T> {
      const values = await adapter.get(item.storage[platform], [item.key]);
      return item.schema.parse(values[item.key]);
    },
    async write<T>(item: StorageItem<T>, value: NoInfer<T>) {
      await adapter.set(
        item.storage[platform],
        item.key,
        item.schema.parse(value),
      );
    },
    subscribe<T>(item: StorageItem<T>, notify: Listener<T>) {
      return adapter.subscribe(item.storage[platform], item.key, (value) =>
        notify(item.schema.parse(value)),
      );
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;
