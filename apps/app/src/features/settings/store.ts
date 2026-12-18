import { create } from "zustand";
import { platform } from "@platform";
import i18n from "../../i18n";
import type { Settings } from "./schema";
import { settingsStorage } from "./storage";

type SettingsUpdate =
  Partial<Settings> | ((settings: Settings) => Partial<Settings>);

type SettingsStore = Settings & {
  updateSettings: (update: SettingsUpdate) => void;
};

function getSettings({ locale, nodeScale }: SettingsStore): Settings {
  return { locale, nodeScale };
}

function getNextSettings(current: Settings, update: SettingsUpdate): Settings {
  const patch = typeof update === "function" ? update(current) : update;
  return { ...current, ...patch };
}

async function applyLocale(locale: Settings["locale"]) {
  const resolvedLocale = locale ?? platform.defaultLocale;
  if (typeof document !== "undefined") {
    document.documentElement.lang = resolvedLocale;
  }
  try {
    await i18n.changeLanguage(resolvedLocale);
  } catch (error: unknown) {
    console.error("Failed to apply locale", error);
  }
}

export const useSettingsStore = create<SettingsStore>()((_set, get) => ({
  ...settingsStorage.schema.parse(undefined),
  updateSettings(update) {
    const next = getNextSettings(getSettings(get()), update);
    void applySettings(next);
    void platform.storage
      .write(settingsStorage, next)
      .catch((error: unknown) => {
        console.error("Failed to save settings", error);
      });
  },
}));

export function applySettings(settings: Settings, initial = false) {
  const previous = useSettingsStore.getState();
  useSettingsStore.setState({
    locale: settings.locale,
    nodeScale: settings.nodeScale,
  });
  if (initial || settings.locale !== previous.locale)
    return applyLocale(settings.locale);
}
