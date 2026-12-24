import assert from "node:assert/strict";
import test from "node:test";
import { createStorage, getMany } from "./index.ts";
import { defineStorage, memoryStorage, webStorage } from "./adapters.ts";

const parse = (value: unknown) => (typeof value === "number" ? value : 0);

const local = { web: "localStorage", extension: "local" } as const;
const item = { key: "count", parse, storage: local } as const;

test("保留 parse 推导和只读元信息", () => {
  const storage = createStorage({ platform: "web" });
  const count = storage.define(item);
  assert.equal(count.key, "count");
  assert.equal(count.parse, parse);
  assert.equal(count.parse(undefined), 0);
  // @ts-expect-error parse 推导的值为 number
  const invalid: (s: string) => Promise<string> = count.set;
  void invalid;
  assert.throws(
    // @ts-expect-error 未注册的平台
    () => createStorage({ platform: "desktop" }),
    /desktop/,
  );
});

test("两种定义方式都只接受同步 parse，set 仍支持异步更新", async () => {
  const storage = createStorage({ platform: "web" });
  const adapter = memoryStorage();
  const asyncParse = async (value: unknown) => parse(value);
  // @ts-expect-error parse 不能返回 Promise
  storage.define({ ...item, parse: asyncParse });
  // @ts-expect-error 自定义适配器也要求同步解析
  defineStorage({ key: "count", adapter, parse: asyncParse });
  storage.define({
    ...item,
    // @ts-expect-error 部分分支异步也不允许
    parse: (value) => (value ? 1 : Promise.resolve(0)),
  });
  const count = defineStorage({ key: "count", adapter, parse });
  assert.equal(await count.set(async (current) => current + 1), 1);
});

test("每项必须显式指定两个平台的存储区域", () => {
  const storage = createStorage({ platform: "web" });
  assert.throws(
    // @ts-expect-error 缺少存储配置
    () => storage.define({ key: "count", parse }),
    /storage.web/,
  );
  assert.throws(
    // @ts-expect-error 缺少网页存储区域
    () => storage.define({ ...item, storage: { extension: "local" } }),
    /storage.web/,
  );
  assert.throws(
    // @ts-expect-error 缺少扩展存储区域
    () => storage.define({ ...item, storage: { web: "localStorage" } }),
    /storage.extension/,
  );
});

test("普通浏览器按指定区域读取，不同实例按区域合并读取", async (t) => {
  const window = Object.assign(new EventTarget(), {
    localStorage: { getItem: () => "1" },
    sessionStorage: { getItem: () => "2" },
  });
  Object.defineProperty(globalThis, "window", {
    value: window,
    configurable: true,
  });
  Object.defineProperty(globalThis, "chrome", {
    value: { runtime: {} },
    configurable: true,
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "chrome");
  });
  const storage = createStorage();
  const count = storage.define(item);
  const session = storage.define({
    ...item,
    storage: { ...local, web: "sessionStorage" },
  });
  const read = t.mock.method(webStorage("localStorage"), "read");
  const other = createStorage().define({ ...item, key: "other" });
  assert.deepEqual(await getMany({ count, session, other }), {
    count: 1,
    session: 2,
    other: 1,
  });
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(read.mock.calls[0].arguments, [["count", "other"]]);
  assert.throws(
    // @ts-expect-error web 不支持扩展区域
    () => storage.define({ ...item, storage: { ...local, web: "sync" } }),
    /web.sync/,
  );
});

test("扩展后台无需 window，Web 配置不影响扩展，显式平台优先", async (t) => {
  const area = (value: number) => ({ get: async () => ({ count: value }) });
  const chrome = {
    runtime: { id: "test" },
    storage: { local: area(3), sync: area(4) },
  };
  Object.defineProperty(globalThis, "chrome", {
    value: chrome,
    configurable: true,
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "chrome");
  });
  const storage = createStorage();
  const count = storage.define({
    ...item,
    storage: { ...local, web: "sessionStorage" },
  });
  assert.equal(await count.get(), 3);
  assert.equal(
    await storage
      .define({ ...item, storage: { ...local, extension: "sync" } })
      .get(),
    4,
  );
  assert.throws(
    () =>
      storage.define({ ...item, storage: { ...local, extension: "session" } }),
    /chrome.storage.session/,
  );
  assert.throws(
    () =>
      storage.define({
        ...item,
        // @ts-expect-error extension 不支持 Web 区域
        storage: { ...local, extension: "sessionStorage" },
      }),
    /extension.sessionStorage/,
  );
  const web = createStorage({ platform: "web" });
  assert.doesNotThrow(() =>
    web.define({ ...item, storage: { ...local, extension: "session" } }),
  );
});

test("指定扩展平台时缺少存储 API 不会回退到 Web", () => {
  const storage = createStorage({ platform: "extension" });
  assert.throws(() => storage.define(item), /chrome.storage/);
});
