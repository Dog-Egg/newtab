import { useMemo, useState } from "react";
import { create } from "zustand";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { platform } from "@platform";
import type {
  CustomEngineDraft,
  StoredSearchEngineSettings,
  UrlSearchEngine,
} from "./schema";
import {
  getAvailableSearchEngines,
  PRESET_SEARCH_ENGINES,
} from "./search-engine-utils";
import { searchStorage } from "./storage";

export const useSearchSettingsStore = create<StoredSearchEngineSettings>(
  () => ({}),
);

export function useSearchEngineSettings() {
  const { t } = useTranslation();
  const settings = useSearchSettingsStore();
  const [isSaving, setSaving] = useState(false);

  const engines = useMemo(
    () =>
      getAvailableSearchEngines(settings, !!platform.search.browserSearch).map(
        (engine) =>
          engine.kind === "browser"
            ? { ...engine, name: t("search.browserDefaultName") }
            : engine,
      ),
    [settings, t],
  );
  const selectedEngine =
    engines.find((engine) => engine.id === settings.selectedEngineId) ??
    engines[0];

  async function update(next: StoredSearchEngineSettings): Promise<boolean> {
    useSearchSettingsStore.setState(next, true);
    setSaving(true);
    try {
      await platform.storage.write(searchStorage, next);
      return true;
    } catch (error) {
      console.error("Failed to save search engine settings", error);
      toast.error(t("search.saveFailed"));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function select(engineId: string) {
    return update({
      ...useSearchSettingsStore.getState(),
      selectedEngineId: engineId,
    });
  }

  function save(draft: CustomEngineDraft, engineId: string) {
    const previous = useSearchSettingsStore.getState();
    const customEngines = previous.customEngines ?? [];
    const entry = { id: engineId, ...draft };
    return update({
      ...previous,
      hiddenDefaultEngineIds: previous.hiddenDefaultEngineIds?.filter(
        (id) => id !== engineId,
      ),
      customEngines: customEngines.some((engine) => engine.id === engineId)
        ? customEngines.map((engine) =>
            engine.id === engineId ? entry : engine,
          )
        : [...customEngines, entry],
    });
  }

  function add(draft: CustomEngineDraft, engineId: string) {
    const previous = useSearchSettingsStore.getState();
    return update({
      ...previous,
      selectedEngineId: engineId,
      customEngines: [
        ...(previous.customEngines ?? []).filter(
          (engine) => engine.id !== engineId,
        ),
        { id: engineId, ...draft },
      ],
    });
  }

  function remove(engine: UrlSearchEngine) {
    const fallback = engines.find((candidate) => candidate.id !== engine.id);
    if (!fallback) return Promise.resolve(false);
    const previous = useSearchSettingsStore.getState();
    const isPreset = PRESET_SEARCH_ENGINES.some(
      (preset) => preset.id === engine.id,
    );
    return update({
      ...previous,
      selectedEngineId:
        selectedEngine.id === engine.id
          ? fallback.id
          : previous.selectedEngineId,
      hiddenDefaultEngineIds: isPreset
        ? [...new Set([...(previous.hiddenDefaultEngineIds ?? []), engine.id])]
        : previous.hiddenDefaultEngineIds,
      customEngines: previous.customEngines?.filter(
        (entry) => entry.id !== engine.id,
      ),
    });
  }

  return {
    engines,
    selectedEngine,
    isSaving,
    select,
    save,
    add,
    remove,
  };
}
