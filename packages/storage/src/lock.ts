const pending = new Map<string, Promise<void>>();

export async function withLock<T>(
  name: string,
  task: () => Promise<T>,
): Promise<T> {
  if (globalThis.navigator?.locks) return navigator.locks.request(name, task);

  // 没有 Web Locks 时，只能协调当前 JS 环境中的写入。
  const previous = pending.get(name) ?? Promise.resolve();
  const result = previous.then(task);
  function release() {
    if (pending.get(name) === tail) pending.delete(name);
  }
  const tail = result.then(release, release);
  pending.set(name, tail);
  return result;
}
