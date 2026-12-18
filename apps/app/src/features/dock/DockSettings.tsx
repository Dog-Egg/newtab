import { useTranslation } from "react-i18next";
import { Select } from "../../components/Select";
import { dockModes, useDockStore, type DockMode } from "./store";

export function DockSettings() {
  const { t } = useTranslation();
  const { mode, setMode } = useDockStore();

  return (
    <section className="py-5 sm:py-6">
      <label
        className="block text-sm font-medium text-glass-strong"
        htmlFor="dock-mode"
      >
        {t("dock.title")}
      </label>
      <Select
        id="dock-mode"
        className="mt-3 w-full"
        value={mode}
        onChange={(event) => setMode(event.currentTarget.value as DockMode)}
      >
        {dockModes.map((value) => (
          <option key={value} value={value}>
            {t(`dock.${value}`)}
          </option>
        ))}
      </Select>
    </section>
  );
}
