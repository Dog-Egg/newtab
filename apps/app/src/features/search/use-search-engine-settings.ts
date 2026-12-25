import { useMemo, useState } from "react";
import { create } from "zustand";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { platform } from "@platform";
import type {
  CustomEngineDraft,
  SearchEngine,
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

function getSelectedEngine(engines: SearchEngine[], id?: string) {
  return engines.find((engine) => engine.id === id) ?? engines[0];
}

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
  const selectedEngine = getSelectedEngine(engines, settings.selectedEngineId);

  async function update(
    apply: (
      current: StoredSearchEngineSettings,
    ) => StoredSearchEngineSettings | undefined,
  ): Promise<boolean> {
    const next = apply(useSearchSettingsStore.getState());
    if (!next) return false;
    useSearchSettingsStore.setState(next, true);
    setSaving(true);
    try {
      const saved = await searchStorage.set((current) => {
        const result = apply(current);
        // 其他页面可能已经删除了备用引擎，取消本次删除并恢复最新配置。
        if (!result && useSearchSettingsStore.getState() === next)
          useSearchSettingsStore.setState(current, true);
        return result;
      });
      return saved !== undefined;
    } catch (error) {
      console.error("Failed to save search engine settings", error);
      toast.error(t("search.saveFailed"));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function select(engineId: string) {
    return update((current) => ({ ...current, selectedEngineId: engineId }));
  }

  function save(draft: CustomEngineDraft, engineId: string) {
    const entry = { id: engineId, ...draft };
    return update((current) => {
      const customEngines = current.customEngines ?? [];
      return {
        ...current,
        hiddenDefaultEngineIds: current.hiddenDefaultEngineIds?.filter(
          (id) => id !== engineId,
        ),
        customEngines: customEngines.some((engine) => engine.id === engineId)
          ? customEngines.map((engine) =>
              engine.id === engineId ? entry : engine,
            )
          : [...customEngines, entry],
      };
    });
  }

  function add(draft: CustomEngineDraft, engineId: string) {
    return update((current) => ({
      ...current,
      selectedEngineId: engineId,
      customEngines: [
        ...(current.customEngines ?? []).filter(
          (engine) => engine.id !== engineId,
        ),
        { id: engineId, ...draft },
      ],
    }));
  }

  function remove(engine: UrlSearchEngine) {
    const isPreset = PRESET_SEARCH_ENGINES.some(
      (preset) => preset.id === engine.id,
    );
    return update((current) => {
      const available = getAvailableSearchEngines(
        current,
        !!platform.search.browserSearch,
      );
      const fallback = available.find(
        (candidate) => candidate.id !== engine.id,
      );
      if (!fallback) return;
      const selected = getSelectedEngine(available, current.selectedEngineId);
      return {
        ...current,
        selectedEngineId:
          selected.id === engine.id ? fallback.id : current.selectedEngineId,
        hiddenDefaultEngineIds: isPreset
          ? [...new Set([...(current.hiddenDefaultEngineIds ?? []), engine.id])]
          : current.hiddenDefaultEngineIds,
        customEngines: current.customEngines?.filter(
          (entry) => entry.id !== engine.id,
        ),
      };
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
