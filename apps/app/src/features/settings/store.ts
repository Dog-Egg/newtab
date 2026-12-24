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
  ...settingsStorage.parse(undefined),
  updateSettings(update) {
    // 即时显示和持锁写入会分别计算一次，函数式更新须保持纯粹。
    function apply(current: Settings) {
      const patch = typeof update === "function" ? update(current) : update;
      return { ...current, ...patch };
    }
    void applySettings(apply(getSettings(get())));
    void settingsStorage.set(apply).catch((error: unknown) => {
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
