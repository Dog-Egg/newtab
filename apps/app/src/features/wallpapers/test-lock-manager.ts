type TestLockCallback<T> = (lock: { name: string } | null) => T;

export function createTestLockManager() {
  const pending = new Map<string, Promise<void>>();

  return {
    idle: () => Promise.all(pending.values()),
    request<T>(
      name: string,
      options: { ifAvailable: true } | TestLockCallback<T>,
      callback?: TestLockCallback<T>,
    ) {
      const previous = pending.get(name);
      if (typeof options !== "function" && previous) {
        return Promise.resolve().then(() => callback?.(null));
      }

      const run = typeof options === "function" ? options : callback;
      const result = (previous ?? Promise.resolve()).then(() =>
        run?.({ name }),
      );
      const release = () => {
        if (pending.get(name) === finished) pending.delete(name);
      };
      const finished = result.then(release, release);
      pending.set(name, finished);
      return result;
    },
  };
}
