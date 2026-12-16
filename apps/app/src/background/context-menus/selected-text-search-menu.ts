import { STORAGE_KEYS } from "../../storage/keys";
import {
  buildSearchUrl,
  getAvailableSearchEngines,
} from "../../features/search/search-engine-utils";
import {
  BROWSER_DEFAULT_ENGINE_ID,
  customEngineDraftSchema,
  searchEngineSettingsSchema,
} from "../../features/search/schema";
import { readSearchEngineSettings } from "../../features/search/storage";
import type { AppLocale } from "../../i18n/locale";
import { getChromeStorage } from "../../platform/chrome-storage";
import { createContextMenuItem } from "./chrome";

const SEARCH_MENU_ID = "search-selected-text";
const SEARCH_ENGINE_MENU_ID_PREFIX = `${SEARCH_MENU_ID}:engine:`;

export const SELECTED_TEXT_SEARCH_MENU_STORAGE_KEYS = [
  STORAGE_KEYS.searchEngineSettings,
] as const;

export async function createSelectedTextSearchMenu(
  items: Record<string, unknown>,
  locale: AppLocale,
) {
  const searchEngines = getAvailableSearchEngines(
    searchEngineSettingsSchema.parse(items[STORAGE_KEYS.searchEngineSettings]),
  );

  await createContextMenuItem({
    id: SEARCH_MENU_ID,
    title: locale === "zh-CN" ? "搜索“%s”" : 'Search "%s"',
    contexts: ["selection"],
  });

  for (const engine of searchEngines) {
    await createContextMenuItem({
      id: `${SEARCH_ENGINE_MENU_ID_PREFIX}${encodeURIComponent(engine.id)}`,
      parentId: SEARCH_MENU_ID,
      title:
        engine.id === BROWSER_DEFAULT_ENGINE_ID
          ? locale === "zh-CN"
            ? "浏览器默认搜索引擎"
            : "Browser default search engine"
          : engine.name,
      contexts: ["selection"],
    });
  }
}

async function searchSelectedText(engineId: string, selectionText: string) {
  const settings = await readSearchEngineSettings(getChromeStorage);
  const engine = getAvailableSearchEngines(settings).find(
    (candidate) => candidate.id === engineId,
  );
  const query = selectionText.trim();
  if (!engine || !query) return;

  if (engine.id === BROWSER_DEFAULT_ENGINE_ID) {
    await chrome.search.query({ text: query, disposition: "NEW_TAB" });
    return;
  }
  if (engine.kind !== "url") return;
  customEngineDraftSchema.parse(engine);
  await chrome.tabs.create({
    url: buildSearchUrl(engine.urlFormat, query),
  });
}

export function handleSelectedTextSearchMenuClick(
  info: chrome.contextMenus.OnClickData,
) {
  const menuItemId = String(info.menuItemId);
  if (!menuItemId.startsWith(SEARCH_ENGINE_MENU_ID_PREFIX)) {
    return false;
  }

  if (info.selectionText) {
    const engineId = decodeURIComponent(
      menuItemId.slice(SEARCH_ENGINE_MENU_ID_PREFIX.length),
    );
    void searchSelectedText(engineId, info.selectionText).catch(console.error);
  }

  return true;
}
