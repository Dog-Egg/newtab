import { afterEach, expect, it, vi } from "vitest";
import { settingsStorage } from "../features/settings/storage";
import { chromeStorage, onChromeStorageChange } from "./chrome-storage";
import { searchStorage } from "../features/search/storage";

const synced = {
  ...settingsStorage,
  storage: { ...settingsStorage.storage, extension: "sync" as const },
};

afterEach(() => vi.unstubAllGlobals());

it("batches by physical area, deduplicates keys and isolates failures", async () => {
  const local = {
    get: vi.fn().mockResolvedValue({ settings: { nodeScale: 1.2 } }),
  };
  const sync = {
    get: vi.fn().mockRejectedValue(new Error("offline")),
    set: vi.fn(),
  };
  vi.stubGlobal("chrome", { storage: { local, sync } });
  const report = vi.fn();
  const data = await chromeStorage.readMany(
    { a: settingsStorage, b: settingsStorage, c: synced },
    report,
  );
  expect(local.get).toHaveBeenCalledExactlyOnceWith(["settings"]);
  expect(sync.get).toHaveBeenCalledExactlyOnceWith(["settings"]);
  expect(data.a.nodeScale).toBe(1.2);
  expect(data.b).toEqual(data.a);
  expect(data.c).toEqual(settingsStorage.schema.parse(undefined));
  expect(report).toHaveBeenCalledOnce();
  await expect(chromeStorage.read(synced)).rejects.toThrow("offline");
  await chromeStorage.write(synced, data.a);
  expect(sync.set).toHaveBeenCalledExactlyOnceWith({ settings: data.a });
});

it("shares the native listener across areas and invalidates a batch once", () => {
  const onChanged = { addListener: vi.fn(), removeListener: vi.fn() };
  vi.stubGlobal("chrome", { storage: { onChanged } });
  const local = vi.fn();
  const sync = vi.fn();
  const invalidate = vi.fn();
  const stopLocal = chromeStorage.subscribe(settingsStorage, local);
  const stopSync = chromeStorage.subscribe(synced, sync);
  const stopBatch = onChromeStorageChange(
    [settingsStorage, searchStorage],
    invalidate,
  );
  expect(onChanged.addListener).toHaveBeenCalledOnce();
  const emit = onChanged.addListener.mock.calls[0][0];
  emit({ settings: { newValue: { nodeScale: 1.1 } } }, "sync");
  expect(sync).toHaveBeenCalledExactlyOnceWith({ nodeScale: 1.1 });
  expect(local).not.toHaveBeenCalled();
  expect(invalidate).not.toHaveBeenCalled();
  emit({ settings: {}, "search-engine-settings": {} }, "local");
  expect(invalidate).toHaveBeenCalledOnce();
  expect(local).toHaveBeenCalledExactlyOnceWith(
    settingsStorage.schema.parse(undefined),
  );
  stopBatch();
  stopLocal();
  expect(onChanged.removeListener).not.toHaveBeenCalled();
  stopSync();
  expect(onChanged.removeListener).toHaveBeenCalledExactlyOnceWith(emit);
});
