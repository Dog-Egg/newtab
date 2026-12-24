import { getMany, type Items, type Snapshot } from "./batch.ts";

// 只订阅提供了回调的项，其余项复用同一次批量读取。
export function observeMany<D extends Items>(
  items: D,
  listeners: {
    [K in keyof D]?: (value: Snapshot<D>[K], initial: boolean) => void;
  },
  onError?: (error: unknown) => void,
) {
  const stops: Array<() => void> = [];
  const pending = new Map<string, unknown>();
  const initializers: Array<(values: Snapshot<D>) => Promise<void>> = [];
  const report = onError ?? ((error: unknown) => console.error(error));
  let active = true;

  function unsubscribe() {
    active = false;
    pending.clear();
    for (const stop of stops.splice(0)) stop();
  }

  function watch<K extends keyof D & string>(name: K) {
    const listener = listeners[name];
    if (!listener || !Object.hasOwn(items, name)) return;

    // 首次回调结束后立即切换到实时通知，后续异步操作由调用方协调。
    let initialized = false;
    const notify = async (value: Snapshot<D>[K]) => {
      try {
        await listener(value, false);
      } catch (error) {
        report(error);
      }
    };

    stops.push(
      items[name].subscribe((value) => {
        if (!active) return;
        if (!initialized) pending.set(name, value);
        else void notify(value as Snapshot<D>[K]);
      }, report),
    );

    initializers.push(async (values) => {
      if (!active) return;
      await listener(values[name], true);
      initialized = true;
      if (active && pending.has(name)) {
        const latest = pending.get(name) as Snapshot<D>[K];
        pending.delete(name);
        await notify(latest);
      }
    });
  }

  async function read() {
    for (const name of Object.keys(listeners)) watch(name);
    const stored = await getMany(items, onError);
    const values = { ...stored, ...Object.fromEntries(pending) } as Snapshot<D>;
    pending.clear();
    return values;
  }

  const snapshot = read();
  const ready = snapshot.then(async (values) => {
    await Promise.all(initializers.map((initialize) => initialize(values)));
  });
  void ready.catch(unsubscribe);
  return { snapshot, ready, unsubscribe };
}
