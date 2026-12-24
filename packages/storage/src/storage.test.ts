import assert from "node:assert/strict";
import test from "node:test";
import {
  chromeStorage,
  type ChromeArea,
  defineStorage,
  memoryStorage,
  webStorage,
  type StorageAdapter,
} from "./adapters.ts";
import { getMany, observeMany, subscribeMany } from "./index.ts";

function parse(value: unknown) {
  if (value === undefined) return 0;
  if (typeof value !== "number") throw new Error("invalid number");
  return value;
}

function counter(adapter: StorageAdapter, key = "count") {
  return defineStorage({ adapter, key, parse });
}

for (const fallback of [false, true]) {
  test(fallback ? "Promise 队列" : "当前环境的锁", async (t) => {
    if (fallback)
      t.mock.getter(globalThis, "navigator", () => ({}) as Navigator);
    const adapter = memoryStorage();
    const a = counter(adapter);
    const b = counter(adapter);
    const change: number[] = [];
    const stop = b.subscribe((value) => change.push(value));
    const failure = new Error("failed");
    const results = await Promise.allSettled([
      a.set(10),
      b.set((n) => n + 1),
      a.set(() => {
        throw failure;
      }),
      b.set(() => undefined),
      a.set((n) => n + 1),
    ]);
    assert.deepEqual(results[2], { status: "rejected", reason: failure });
    assert.deepEqual(results[3], { status: "fulfilled", value: undefined });
    assert.deepEqual(change, [10, 11, 12]);
    stop();
    await Promise.all(Array.from({ length: 20 }, () => b.set((n) => n + 1)));
    assert.equal(await a.get(), 32);
    assert.equal(change.length, 3);
  });
}

test("直接赋值无需读取，写入前校验，批量读取合并同区域重复键", async (t) => {
  const adapter = memoryStorage();
  const read = t.mock.method(adapter, "read");
  const a = counter(adapter);
  await a.set(2);
  // @ts-expect-error 错误类型也需要运行时校验
  await assert.rejects(a.set("bad"), /invalid number/);
  assert.equal(read.mock.callCount(), 0);
  const values = await getMany({
    a,
    b: counter(adapter),
    c: counter(adapter, "other"),
  });
  const n: number = values.a;
  assert.equal(n, 2);
  assert.deepEqual(values, { a: 2, b: 2, c: 0 });
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(read.mock.calls[0].arguments, [["count", "other"]]);
});

test(
  "同一键的直接写入等待函数式更新，其他键可以先完成",
  { timeout: 3000 },
  async () => {
    const adapter = memoryStorage();
    const read = adapter.read;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    adapter.read = async (keys) => {
      await gate;
      return read(keys);
    };
    const a = counter(adapter);
    const pending = a.set((n) => n + 1);
    const replace = a.set(8);
    try {
      await counter(adapter, "other").set(5);
      assert.equal((await read(["count"])).count, undefined);
    } finally {
      release();
    }
    await Promise.all([pending, replace]);
    assert.equal(await a.get(), 8);
  },
);

test("Web 同文档订阅和其他文档的清空事件", async () => {
  const data = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  };
  const target = Object.assign(new EventTarget(), { localStorage });
  Object.defineProperty(globalThis, "window", {
    value: target,
    configurable: true,
  });
  try {
    const seen: number[] = [];
    const stop = counter(webStorage("localStorage")).subscribe((n) =>
      seen.push(n),
    );
    await counter(webStorage("localStorage")).set(3);
    data.clear();
    target.dispatchEvent(
      Object.assign(new Event("storage"), {
        key: null,
        storageArea: localStorage,
      }),
    );
    stop();
    assert.deepEqual(seen, [3, 0]);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});

test("Chrome 按键分发变更并解除监听", async () => {
  const changes = new Set<
    (values: Record<string, { newValue?: unknown }>) => void
  >();
  const area = (): ChromeArea => ({
    get: async () => ({ count: 1 }),
    set: async (values) => {
      for (const listener of changes)
        listener({ count: { newValue: values.count } });
    },
    onChanged: {
      addListener: (fn) => changes.add(fn),
      removeListener: (fn) => changes.delete(fn),
    },
  });
  const storage = { local: area(), sync: area(), session: area() };
  const adapter = chromeStorage("local", storage);
  const sync = chromeStorage("sync", storage);
  const session = chromeStorage("session", storage);
  assert.equal(adapter.area, "chrome.storage.local");
  assert.equal(sync.area, "chrome.storage.sync");
  assert.equal(session.area, "chrome.storage.session");
  assert.equal(chromeStorage("local", storage), adapter);
  const seen: number[] = [];
  const stop = counter(adapter).subscribe((n) => seen.push(n));
  const invalidate = () => {
    batches++;
  };
  let batches = 0;
  const stopBatch = subscribeMany(
    [counter(adapter), counter(adapter, "second")],
    invalidate,
  );
  assert.equal(changes.size, 1);
  await counter(adapter).set((n) => n + 1);
  for (const emit of changes) {
    emit({ count: {}, second: { newValue: 2 } });
    emit({ other: { newValue: 3 } });
  }
  assert.equal(batches, 2);
  stop();
  assert.equal(changes.size, 1);
  stopBatch();
  assert.deepEqual(seen, [2, 0]);
  assert.equal(changes.size, 0);
});

test("异步更新等待期间同键写入排队，跳过或拒绝后仍可继续", async () => {
  const adapter = memoryStorage();
  const a = counter(adapter);
  const seen: number[] = [];
  const stop = a.subscribe((n) => seen.push(n));
  const first = a.set(async (n) => {
    await counter(adapter, "other").set(5);
    return n + 1;
  });
  const skip = a.set(async () => undefined);
  const fail = a.set(async () => {
    throw new Error("failed");
  });
  const last = a.set(async (n) => n + 1);
  await assert.rejects(fail, /failed/);
  assert.deepEqual(await Promise.all([first, skip, last]), [1, undefined, 2]);
  assert.deepEqual(seen, [1, 2]);
  stop();
});

test("启动读取期间保留最后一次变更，未监听的键只读取一次", async (t) => {
  const adapter = memoryStorage();
  const subscribe = t.mock.method(adapter, "subscribe");
  const count = counter(adapter);
  const other = counter(adapter, "other");
  const read = adapter.read;
  adapter.read = async (keys) => {
    const stale = await read(keys);
    await count.set(1);
    await count.set(2);
    return stale;
  };
  const seen: [number, boolean][] = [];
  const observation = observeMany(
    { count, other },
    { count: (value, initial) => seen.push([value, initial]) },
  );
  assert.deepEqual(await observation.snapshot, { count: 2, other: 0 });
  await observation.ready;
  assert.equal(subscribe.mock.callCount(), 1);
  await count.set(3);
  observation.unsubscribe();
  await count.set(4);
  assert.deepEqual(seen, [
    [2, true],
    [3, false],
  ]);
});

test("读取失败或提前取消都会释放启动订阅", async (t) => {
  const adapter = memoryStorage();
  const stop = t.mock.fn();
  adapter.subscribe = () => stop;
  const items = { count: counter(adapter) };
  const listener = t.mock.fn();
  const early = observeMany(items, { count: listener });
  early.unsubscribe();
  await early.ready;
  adapter.read = async () => {
    throw new Error("offline");
  };
  const failed = observeMany(items, { count: listener });
  await assert.rejects(failed.ready, /offline/);
  failed.unsubscribe();
  assert.equal(listener.mock.callCount(), 0);
  assert.equal(stop.mock.callCount(), 2);
});

test("批量读取只对失败的区域使用默认值", async (t) => {
  const a = counter(memoryStorage());
  await a.set(9);
  const broken = memoryStorage();
  broken.read = async () => {
    throw new Error("offline");
  };
  const report = t.mock.fn();
  assert.deepEqual(await getMany({ a, b: counter(broken) }, report), {
    a: 9,
    b: 0,
  });
  assert.equal(report.mock.callCount(), 1);
});

test("ready 等待异步初始化，初始化失败时释放监听", async (t) => {
  const adapter = memoryStorage();
  const stop = t.mock.fn();
  adapter.subscribe = () => stop;
  const observer = observeMany(
    { count: counter(adapter) },
    {
      count: async () => {
        throw new Error("initialization failed");
      },
    },
  );
  await assert.rejects(observer.ready, /initialization failed/);
  assert.equal(stop.mock.callCount(), 1);
});

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

test("排队的直接写入保留调用时的嵌套数据", async () => {
  const item = defineStorage({
    adapter: memoryStorage(),
    key: "settings",
    parse: (value) =>
      (value ?? { nested: { count: 0 } }) as { nested: { count: number } },
  });
  const hold = gate();
  const first = item.set(async (current) => {
    await hold.wait;
    return current;
  });
  const value = { nested: { count: 1 } };
  const second = item.set(value);
  value.nested.count = 10;
  hold.open();
  await first;
  assert.equal((await second).nested.count, 1);
  assert.equal((await item.get()).nested.count, 1);
});

test(
  "异步初始化期间只保留该项最后一次变化，其他项独立更新",
  { timeout: 3000 },
  async () => {
    const adapter = memoryStorage();
    const count = counter(adapter),
      other = counter(adapter, "other");
    const started = gate(),
      hold = gate();
    const seen: number[] = [],
      independent: number[] = [];
    const observation = observeMany(
      { count, other },
      {
        count: async (value, initial) => {
          if (initial) {
            started.open();
            await hold.wait;
          }
          seen.push(value);
        },
        other: (value) => independent.push(value),
      },
    );
    await started.wait;
    await count.set(1);
    await count.set(2);
    await other.set(3);
    hold.open();
    await observation.ready;
    observation.unsubscribe();
    assert.deepEqual(independent, [0, 3]);
    assert.deepEqual(seen, [0, 2]);
  },
);

test(
  "只读快照不等待异步初始化，取消后丢弃初始化期间的变更",
  { timeout: 3000 },
  async () => {
    const adapter = memoryStorage();
    const item = counter(adapter);
    const other = counter(adapter, "other");
    await other.set(9);
    const hold = gate();
    const seen: number[] = [];
    const observation = observeMany(
      { item, other },
      {
        item: async (value) => {
          seen.push(value);
          await hold.wait;
        },
      },
    );
    const snapshot = await observation.snapshot;
    assert.equal(snapshot.other, 9);
    await item.set(7);
    observation.unsubscribe();
    hold.open();
    assert.equal(await observation.ready, undefined);
    assert.deepEqual(seen, [0]);
  },
);

test(
  "实时更新无需等待前一次回调，单次失败不影响后续变更",
  { timeout: 3000 },
  async () => {
    const count = counter(memoryStorage());
    const hold = gate(),
      finished = gate();
    const applied: number[] = [],
      errors: unknown[] = [];
    const failure = new Error("apply failed");
    const observation = observeMany(
      { count },
      {
        count: async (n) => {
          if (n === 1) await hold.wait;
          if (n === 2) throw failure;
          applied.push(n);
          if (n === 1) finished.open();
        },
      },
      (error) => errors.push(error),
    );
    await observation.ready;
    await count.set(1);
    await count.set(2);
    await count.set(3);
    assert.deepEqual(applied, [0, 3]);
    hold.open();
    await finished.wait;
    observation.unsubscribe();
    assert.deepEqual(applied, [0, 3, 1]);
    assert.deepEqual(errors, [failure]);
  },
);

test(
  "取消订阅阻止新通知，已开始的回调仍可完成",
  { timeout: 3000 },
  async () => {
    const count = counter(memoryStorage());
    const hold = gate(),
      started = gate(),
      finished = gate();
    const seen: number[] = [];
    const observer = observeMany(
      { count },
      {
        count: async (n) => {
          seen.push(n);
          if (n === 1) {
            started.open();
            await hold.wait;
            finished.open();
          }
        },
      },
    );
    await observer.ready;
    await count.set(1);
    await started.wait;
    observer.unsubscribe();
    await count.set(2);
    hold.open();
    await finished.wait;
    assert.deepEqual(seen, [0, 1]);
  },
);

test(
  "ready 只等待首次回调和一次补发，补发期间的更新直接执行",
  { timeout: 3000 },
  async () => {
    const count = counter(memoryStorage());
    const first = gate(),
      second = gate(),
      last = gate();
    const started = gate(),
      replay = gate(),
      done = gate();
    const applied: number[] = [];
    const observer = observeMany(
      { count },
      {
        count: async (n) => {
          if (n === 0) started.open();
          if (n === 1) replay.open();
          await [first, second, last][n].wait;
          applied.push(n);
          if (n === 2) done.open();
        },
      },
    );
    await started.wait;
    await count.set(1);
    first.open();
    await replay.wait;
    await count.set(2);
    let ready = false;
    void observer.ready.then(() => {
      ready = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(ready, false);
    second.open();
    await observer.ready;
    assert.deepEqual(applied, [0, 1]);
    last.open();
    await done.wait;
    observer.unsubscribe();
    assert.deepEqual(applied, [0, 1, 2]);
  },
);

test(
  "其他项仍在初始化时，已完成初始化的项不会延长 ready",
  { timeout: 3000 },
  async () => {
    const adapter = memoryStorage();
    const count = counter(adapter),
      other = counter(adapter, "other");
    const init = gate(),
      started = gate(),
      finish = gate();
    const applied: number[] = [];
    const observer = observeMany(
      { count, other },
      {
        count: () => init.wait,
        other: async (value, initial) => {
          if (initial) return;
          started.open();
          await finish.wait;
          applied.push(value);
        },
      },
    );
    await observer.snapshot;
    // 让 other 的首次回调完成，count 仍在等待 init。
    await new Promise((resolve) => setImmediate(resolve));
    await other.set(1);
    await started.wait;
    init.open();
    await observer.ready;
    assert.deepEqual(applied, []);
    finish.open();
    observer.unsubscribe();
  },
);

test("observeMany 将订阅解析错误交给 onError 并继续接收有效值", async () => {
  const adapter = memoryStorage();
  const seen: number[] = [];
  const errors: unknown[] = [];
  const observer = observeMany(
    { count: counter(adapter) },
    { count: (value) => seen.push(value) },
    (error) => errors.push(error),
  );
  await observer.ready;
  await adapter.write("count", "invalid");
  await adapter.write("count", 2);
  observer.unsubscribe();
  await adapter.write("count", "invalid");
  assert.deepEqual(seen, [0, 2]);
  assert.equal(errors.length, 1);
  assert.match(String(errors[0]), /invalid number/);
});
