import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function loadItems() {
  vi.stubGlobal("__PLATFORM__", "extension");
  const { settingsStorage } = await import("../features/settings/storage");
  const { searchStorage } = await import("../features/search/storage");
  const { storage } = await import("../storage/storage");
  const synced = storage.define({
    key: settingsStorage.key,
    parse: settingsStorage.parse,
    storage: { extension: "sync", web: "sessionStorage" },
  });
  return { settingsStorage, searchStorage, synced };
}

it("batches by physical area, deduplicates keys and isolates failures", async () => {
  const local = {
    get: vi.fn().mockResolvedValue({ settings: { nodeScale: 1.2 } }),
  };
  const sync = {
    get: vi.fn().mockRejectedValue(new Error("offline")),
    set: vi.fn(),
  };
  vi.stubGlobal("chrome", { storage: { local, sync } });
  const { settingsStorage, synced } = await loadItems();
  const { getMany } = await import("@project/storage");
  const report = vi.fn();
  const data = await getMany(
    { a: settingsStorage, b: settingsStorage, c: synced },
    report,
  );
  expect(local.get).toHaveBeenCalledExactlyOnceWith(["settings"]);
  expect(sync.get).toHaveBeenCalledExactlyOnceWith(["settings"]);
  expect(data.a.nodeScale).toBe(1.2);
  expect(data.b).toEqual(data.a);
  expect(data.c).toEqual(settingsStorage.parse(undefined));
  expect(report).toHaveBeenCalledOnce();
  await expect(synced.get()).rejects.toThrow("offline");
  await synced.set(data.a);
  expect(sync.set).toHaveBeenCalledExactlyOnceWith({ settings: data.a });
});

it("shares the native listener within an area and invalidates a batch once", async () => {
  const onChanged = { addListener: vi.fn(), removeListener: vi.fn() };
  const syncChanged = { addListener: vi.fn(), removeListener: vi.fn() };
  vi.stubGlobal("chrome", {
    storage: { local: { onChanged }, sync: { onChanged: syncChanged } },
  });
  const { settingsStorage, searchStorage, synced } = await loadItems();
  const local = vi.fn();
  const sync = vi.fn();
  const invalidate = vi.fn();
  const stopLocal = settingsStorage.subscribe(local);
  const stopSync = synced.subscribe(sync);
  const { subscribeMany } = await import("@project/storage");
  const stopBatch = subscribeMany([settingsStorage, searchStorage], invalidate);
  expect(onChanged.addListener).toHaveBeenCalledOnce();
  const emit = onChanged.addListener.mock.calls[0][0];
  syncChanged.addListener.mock.calls[0][0]({
    settings: { newValue: { nodeScale: 1.1 } },
  });
  expect(sync).toHaveBeenCalledExactlyOnceWith({ nodeScale: 1.1 });
  expect(local).not.toHaveBeenCalled();
  expect(invalidate).not.toHaveBeenCalled();
  emit({ settings: {}, "search-engine-settings": {} });
  expect(invalidate).toHaveBeenCalledOnce();
  expect(local).toHaveBeenCalledExactlyOnceWith(
    settingsStorage.parse(undefined),
  );
  stopBatch();
  expect(onChanged.removeListener).not.toHaveBeenCalled();
  stopLocal();
  stopSync();
  expect(onChanged.removeListener).toHaveBeenCalledExactlyOnceWith(emit);
});
