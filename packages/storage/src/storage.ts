import { withLock } from "./lock.ts";

type Change = {
  /** null 表示整个区域已清空。 */
  keys: readonly string[] | null;
  read(key: string): unknown;
};

export interface StorageAdapter {
  /** 指向同一存储区域的适配器必须使用相同的名称。 */
  readonly area: string;
  read(keys: string[]): Promise<Record<string, unknown>>;
  write(key: string, value: unknown): Promise<void>;
  subscribe(notify: (change: Change) => void): () => void;
}

export type ItemOptions<T> = {
  key: string;
  parse: (value: unknown) => Exclude<T, PromiseLike<unknown>>;
};

export const adapterKey = Symbol("storage adapter");
type Updater<T> = (current: T) => T | undefined | Promise<T | undefined>;

export interface StorageItem<T> {
  readonly key: string;
  readonly parse: ItemOptions<T>["parse"];
  readonly [adapterKey]: StorageAdapter;
  get(): Promise<T>;
  set(value: T): Promise<T>;
  set(update: Updater<T>): Promise<T | undefined>;
  subscribe(
    listener: (value: T) => void,
    onError?: (error: unknown) => void,
  ): () => void;
}

export function defineStorage<T>(
  options: ItemOptions<T> & { adapter: StorageAdapter },
): StorageItem<T> {
  const { adapter, key, parse } = options;
  const lock = JSON.stringify(["@project/storage", adapter.area, key]);

  async function get() {
    const values = await adapter.read([key]);
    return parse(Object.hasOwn(values, key) ? values[key] : undefined);
  }

  function set(value: T): Promise<T>;
  function set(update: Updater<T>): Promise<T | undefined>;
  async function set(input: T | Updater<T>) {
    // 直接赋值在排队前复制，函数式更新在持锁后读取。
    if (typeof input !== "function") input = structuredClone(input);
    return withLock<T | undefined>(lock, async () => {
      let next: T;
      if (typeof input === "function") {
        const result = await (input as Updater<T>)(await get());
        if (result === undefined) return;
        next = result;
      } else {
        next = input;
      }
      const value = parse(next);
      if (value === undefined) throw new TypeError("Cannot store undefined");
      await adapter.write(key, value);
      return value;
    });
  }

  return {
    key,
    parse,
    [adapterKey]: adapter,
    get,
    set,
    subscribe: (listener, onError) =>
      adapter.subscribe(({ keys, read }) => {
        if (keys !== null && !keys.includes(key)) return;
        let value: T;
        try {
          value = parse(read(key));
        } catch (error) {
          if (!onError) throw error;
          onError(error);
          return;
        }
        listener(value);
      }),
  };
}
