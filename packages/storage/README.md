# @project/storage

用同一套 API 在网页和 Chrome 扩展中读写、订阅数据。下面的 TypeScript 示例可以按顺序放在同一个模块中运行。

## 定义存储项

以一个计数器为例。第一次读取时，如果还没有保存过数字，返回 `0`。

```ts
import { createStorage } from "@project/storage";

const storage = createStorage();
const count = storage.define({
  key: "count",
  parse: (value) =>
    typeof value === "number" && Number.isFinite(value) ? value : 0,
  storage: { web: "localStorage", extension: "local" },
});
```

- `key` 是存储区域内的键名。上例在网页中读写 `localStorage` 的 `"count"`，在扩展中读写 `chrome.storage.local` 的同名键。
- `parse` 是同步解析函数，签名为 `(value: unknown) => T`。读写时都会调用它，键不存在时传入 `undefined`。上例把缺失或无效的值转为 `0`，TypeScript 据此推导出 `count.get()` 返回 `Promise<number>`。
- `storage` 必须同时指定网页区域（`localStorage` 或 `sessionStorage`）和扩展区域（`local`、`sync` 或 `session`）。`createStorage()` 自动识别平台，只访问对应区域。也可以用 `createStorage({ platform: "extension" })` 指定平台。

存储值应能用 JSON 表示。存储项公开只读的 `key` 和 `parse`。例如，`count.key` 是 `"count"`，`count.parse(undefined)` 返回 `0`，无需读取存储。

## 读取、更新与订阅

```ts
console.log(await count.get());
const stop = count.subscribe((value) => console.log("计数变为", value));
await count.set(5);
await count.set((latest) => latest + 1);
stop(); // 取消订阅
```

- `subscribe(listener, onError?)` 可通过第二个参数处理变更值的读取或解析错误。出错时跳过本次通知，后续订阅仍然有效。
- `set(value)` 替换整个值。只改部分字段时用 `set(latest => ...)`，避免用之前读取的旧值覆盖其他更新。回调返回 `undefined` 可跳过写入。
- 同一区域、同一键的写入依次执行。跨页面协调需要各方共用同一把 Web Lock。缺少 Web Locks 时，只在当前模块实例内排队。读取不排队，依赖写入结果时先 `await set(...)`。
- `set` 支持异步回调，执行期间会持锁。不要在回调中等待同一个键的另一次写入，否则会死锁。

## 批量读取与订阅

再定义一个布尔值。`getMany` 一次读取多个值，`subscribeMany` 在任一项变化时调用同一个函数，回调不接收新值。

```ts
import { getMany, subscribeMany } from "@project/storage";

const enabled = storage.define({
  key: "enabled",
  parse: (value) => value === true,
  storage: { web: "sessionStorage", extension: "local" },
});

console.log(await getMany({ count, enabled }));
const stopMany = subscribeMany([count, enabled], () => {
  console.log("计数或开关发生变化");
});
await enabled.set(true);
stopMany();
```

## 读取初始值并持续订阅

`observeMany` 先订阅再读取，避免漏掉读取期间的变更。下面的示例读取两项的初始值，只持续订阅 `count`。

```ts
import { observeMany } from "@project/storage";

const observer = observeMany(
  { count, enabled },
  {
    count(value, initial) {
      console.log(initial ? "初始计数" : "计数变为", value);
    },
  },
);

console.log(await observer.snapshot);
await observer.ready;
await count.set((latest) => latest + 1);
observer.unsubscribe();
```

- `snapshot` 返回初始快照，包含读取期间收到的最新值。后续更新不会改写这份快照。
- `ready` 是 `Promise<void>`。每项独立执行首次回调（`initial: true`），期间只保留该项最后一次变更。首次回调完成后，如有变更就补发一次（`initial: false`）。`ready` 等待所有项的首次回调及这一次补发完成。
- 每项从首次回调完成起就直接通知新变更，即使补发或其他项的初始化仍在进行。实时更新不会延长 `ready`，同一项的异步回调可能并发执行。如需按顺序处理更新，由调用方控制。
- `unsubscribe()` 停止新通知并丢弃尚未补发的变更。已经开始的回调仍会继续执行。
- 首次回调失败时，`ready` 拒绝并自动取消订阅。订阅期间读取、解析变更值或执行后续回调失败时，错误会交给第三个参数 `onError` 处理，默认打印错误，后续更新仍会继续。

## 自定义存储

测试和自定义后端可从 `@project/storage/adapters` 导入 `defineStorage`、`StorageAdapter`、`memoryStorage`、`webStorage` 和 `chromeStorage`。用 `webStorage("localStorage")` 或 `chromeStorage("local")` 获取指定区域的适配器。同一区域的存储项应复用同一适配器，以便合并批量读取。

```ts
import { defineStorage, memoryStorage } from "@project/storage/adapters";

const message = defineStorage({
  adapter: memoryStorage(),
  key: "message",
  parse: (value) => (typeof value === "string" ? value : ""),
});

await message.set("hello");
console.log(await message.get()); // "hello"
```
