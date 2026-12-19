import { platform } from "@platform";
import { useTranslation } from "react-i18next";
import { Select } from "../../../components/Select";
import { DockSettings } from "../../dock/DockSettings";
import { LauncherSizeSettings } from "../../launcher/LauncherSizeSettings";
import type { Settings } from "../schema";
import { useSettingsStore } from "../store";

export function GeneralSettings() {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const updateSettings = useSettingsStore((state) => state.updateSettings);

  return (
    <div className="divide-y divide-white/10">
      <section
        className="pb-5 sm:pb-6"
        aria-labelledby="language-settings-title"
      >
        <h3
          id="language-settings-title"
          className="text-sm font-medium text-glass-strong"
        >
          {t("settings.language")}
        </h3>
        <Select
          id="settings-language"
          className="mt-3 w-full"
          value={locale ?? platform.defaultLocale}
          aria-labelledby="language-settings-title"
          onChange={(event) =>
            updateSettings({
              locale: event.currentTarget.value as Settings["locale"],
            })
          }
        >
          <option value="en">{t("settings.english")}</option>
          <option value="es">{t("settings.spanish")}</option>
          <option value="zh-CN">{t("settings.chinese")}</option>
        </Select>
      </section>

      <LauncherSizeSettings />
      <DockSettings />
    </div>
  );
}
