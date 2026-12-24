import {
  adapterKey,
  type StorageAdapter,
  type StorageItem,
} from "./storage.ts";

export type Items = Record<string, StorageItem<unknown>>;
export type Snapshot<D extends Items> = {
  [K in keyof D]: Awaited<ReturnType<D[K]["get"]>>;
};

// 按适配器批量读取，不保证跨区域快照的一致性。
export async function getMany<D extends Items>(
  items: D,
  onError?: (error: unknown) => void,
): Promise<Snapshot<D>> {
  const groups = groupKeys(Object.values(items));
  const snapshots = new Map<StorageAdapter, Record<string, unknown>>();
  await Promise.all(
    Array.from(groups, async ([adapter, keys]) => {
      try {
        snapshots.set(adapter, await adapter.read([...keys]));
      } catch (error) {
        if (!onError) throw error;
        onError(error);
      }
    }),
  );

  return Object.fromEntries(
    Object.entries(items).map(([name, item]) => {
      const { [adapterKey]: adapter, key, parse } = item;
      const values = snapshots.get(adapter);
      return [
        name,
        parse(values && Object.hasOwn(values, key) ? values[key] : undefined),
      ];
    }),
  ) as Snapshot<D>;
}

function groupKeys(items: readonly StorageItem<unknown>[]) {
  const groups = new Map<StorageAdapter, Set<string>>();
  for (const item of items) {
    const { [adapterKey]: adapter, key } = item;
    const keys = groups.get(adapter) ?? new Set<string>();
    keys.add(key);
    groups.set(adapter, keys);
  }

  return groups;
}

// 仅通知失效，不读取数据。同一个原生批次命中多个键也只通知一次。
export function subscribeMany(
  items: readonly StorageItem<unknown>[],
  notify: () => void,
) {
  const stops: Array<() => void> = [];
  try {
    for (const [adapter, keys] of groupKeys(items)) {
      stops.push(
        adapter.subscribe((change) => {
          if (change.keys === null || change.keys.some((key) => keys.has(key)))
            notify();
        }),
      );
    }
  } catch (error) {
    stops.forEach((stop) => stop());
    throw error;
  }
  return () => stops.forEach((stop) => stop());
}
