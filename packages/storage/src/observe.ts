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
  const report = onError ?? console.error;
  let changes: Record<string, unknown> | undefined = Object.create(null);
  let active = true;

  function unsubscribe() {
    active = false;
    changes = undefined;
    for (const stop of stops.splice(0)) stop();
  }

  const names = Object.keys(listeners).filter(
    (name) => listeners[name] && Object.hasOwn(items, name),
  );

  async function read() {
    for (const name of names) {
      const stop = items[name].subscribe(async (value) => {
        if (!active) return;
        if (changes) {
          changes[name] = value;
          return;
        }
        try {
          await listeners[name]?.(value as Snapshot<D>[string], false);
        } catch (error) {
          report(error);
        }
      }, report);
      stops.push(stop);
    }

    // 只在批量读取期间合并变更，之后直接通知。
    const stored = await getMany(items, onError);
    const values = { ...stored, ...changes };
    changes = undefined;
    return values;
  }

  const snapshot = read();
  const ready = snapshot.then(async (values) => {
    await Promise.all(
      names.map(async (name) => {
        if (active) await listeners[name]?.(values[name], true);
      }),
    );
  });
  void ready.catch(unsubscribe);
  return { snapshot, ready, unsubscribe };
}
