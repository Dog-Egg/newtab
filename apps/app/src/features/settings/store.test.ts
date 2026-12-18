import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Settings } from "./schema";

const mocks = vi.hoisted(() => ({
  write: vi.fn(() => Promise.resolve()),
  changeLanguage: vi.fn(() => Promise.resolve()),
}));

vi.mock("@platform", () => ({
  platform: { defaultLocale: "en", storage: mocks },
}));

vi.mock("../../i18n", () => ({
  default: { changeLanguage: mocks.changeLanguage },
}));

const settings: Settings = {
  locale: "en",
  nodeScale: 1,
};

async function loadStore(initialSettings = settings) {
  const store = await import("./store");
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
    const { useSettingsStore } = await loadStore();

    useSettingsStore.getState().updateSettings({ nodeScale: 1.2 });

    expect(mocks.changeLanguage).toHaveBeenCalledWith("en");
    expect(useSettingsStore.getState().nodeScale).toBe(1.2);
    expect(mocks.write).toHaveBeenCalledWith(
      expect.objectContaining({ key: "settings" }),
      {
        ...settings,
        nodeScale: 1.2,
      },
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
    expect(mocks.write).toHaveBeenCalledWith(
      expect.objectContaining({ key: "settings" }),
      {
        ...persistedSettings,
        nodeScale: 1.2,
      },
    );
  });
});
