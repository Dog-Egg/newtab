import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Settings } from "./schema";

const mocks = vi.hoisted(() => ({
  write: vi.fn(),
  changeLanguage: vi.fn(() => Promise.resolve()),
}));

vi.mock("@platform", () => ({
  platform: { defaultLocale: "en" },
}));

vi.mock("../../i18n", () => ({
  default: { changeLanguage: mocks.changeLanguage },
}));

const settings: Settings = {
  locale: "en",
  nodeScale: 1,
};

async function loadStore(initialSettings = settings, stored = initialSettings) {
  const store = await import("./store");
  const { settingsStorage } = await import("./storage");
  const { webStorage } = await import("@project/storage/adapters");
  const area = webStorage("sessionStorage");
  vi.spyOn(area, "read").mockResolvedValue({ [settingsStorage.key]: stored });
  vi.spyOn(area, "write").mockImplementation(mocks.write);
  await store.applySettings(initialSettings, true);
  return store;
}

beforeEach(() => {
  vi.resetModules();
  mocks.write.mockReset();
  mocks.changeLanguage.mockReset();
  mocks.write.mockResolvedValue(undefined);
  mocks.changeLanguage.mockResolvedValue(undefined);
});

describe("settings store", () => {
  it("initializes from storage, then updates and persists settings", async () => {
    const { useSettingsStore } = await loadStore(settings, {
      ...settings,
      locale: "es",
    });

    useSettingsStore.getState().updateSettings({ nodeScale: 1.2 });

    expect(mocks.changeLanguage).toHaveBeenCalledWith("en");
    expect(useSettingsStore.getState().nodeScale).toBe(1.2);
    await vi.waitFor(() =>
      expect(mocks.write).toHaveBeenCalledWith("settings", {
        locale: "es",
        nodeScale: 1.2,
      }),
    );
  });

  it("computes relative changes against the latest stored settings", async () => {
    const { useSettingsStore } = await loadStore(settings, {
      locale: "es",
      nodeScale: 0.8,
    });
    useSettingsStore
      .getState()
      .updateSettings(({ nodeScale }) => ({ nodeScale: nodeScale + 0.1 }));
    expect(useSettingsStore.getState().nodeScale).toBeCloseTo(1.1);
    await vi.waitFor(() =>
      expect(mocks.write).toHaveBeenCalledWith("settings", {
        locale: "es",
        nodeScale: 0.9,
      }),
    );
  });

  it("applies storage changes without saving them again", async () => {
    const { useSettingsStore, applySettings } = await loadStore();
    applySettings({ ...settings, nodeScale: 1.2 });
    expect(useSettingsStore.getState().nodeScale).toBe(1.2);
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("preserves an unset locale while applying the platform default", async () => {
    const persistedSettings = { ...settings, locale: undefined };
    const { useSettingsStore } = await loadStore(persistedSettings);

    useSettingsStore.getState().updateSettings({ nodeScale: 1.2 });

    expect(useSettingsStore.getState().locale).toBeUndefined();
    expect(mocks.changeLanguage).toHaveBeenCalledWith("en");
    await vi.waitFor(() =>
      expect(mocks.write).toHaveBeenCalledWith("settings", {
        ...persistedSettings,
        nodeScale: 1.2,
      }),
    );
  });
});
