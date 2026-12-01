import { useTranslation } from "react-i18next";
import { Select } from "../../components/Select";
import { useWallpapersStore } from "./store";

const hourMs = 60 * 60 * 1000;
const intervalHours = [1, 3, 6, 12, 24, 72, 168];

export function AutoSwitchSelect() {
  const { t } = useTranslation();
  const intervalMs = useWallpapersStore((state) => state.autoSwitchInterval);
  const setInterval = useWallpapersStore(
    (state) => state.setAutoSwitchInterval,
  );

  return (
    <div className="flex items-center justify-between gap-3">
      <label
        htmlFor="wallpaper-auto-switch"
        className="text-xs font-semibold text-glass-content"
      >
        {t("settings.wallpaperAutoSwitch.label")}
      </label>
      <Select
        id="wallpaper-auto-switch"
        value={intervalMs ?? ""}
        onChange={({ currentTarget: { value } }) =>
          void setInterval(value === "" ? undefined : Number(value))
        }
      >
        <option value="">{t("settings.wallpaperAutoSwitch.off")}</option>
        {intervalHours.map((hours) => (
          <option key={hours} value={hours * hourMs}>
            {hours < 24
              ? t("settings.wallpaperAutoSwitch.hours", { count: hours })
              : t("settings.wallpaperAutoSwitch.days", { count: hours / 24 })}
          </option>
        ))}
      </Select>
    </div>
  );
}
