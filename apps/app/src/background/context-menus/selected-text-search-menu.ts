import {
  buildSearchUrl,
  getAvailableSearchEngines,
} from "../../features/search/search-engine-utils";
import {
  BROWSER_DEFAULT_ENGINE_ID,
  customEngineDraftSchema,
  type StoredSearchEngineSettings,
} from "../../features/search/schema";
import { searchStorage } from "../../features/search/storage";
import type { AppLocale } from "../../i18n/locale";
import { chromeStorage } from "../../platform/chrome-storage";
import { createContextMenuItem } from "./chrome";

const menuLabels = {
  en: {
    search: 'Search "%s"',
    browserDefault: "Browser default search engine",
  },
  es: {
    search: "Buscar «%s»",
    browserDefault: "Buscador predeterminado del navegador",
  },
  "zh-CN": { search: "搜索“%s”", browserDefault: "浏览器默认搜索引擎" },
} satisfies Record<AppLocale, { search: string; browserDefault: string }>;

const SEARCH_MENU_ID = "search-selected-text";
const SEARCH_ENGINE_MENU_ID_PREFIX = `${SEARCH_MENU_ID}:engine:`;

export async function createSelectedTextSearchMenu(
  settings: StoredSearchEngineSettings,
  locale: AppLocale,
) {
  const searchEngines = getAvailableSearchEngines(settings);

  await createContextMenuItem({
    id: SEARCH_MENU_ID,
    title: menuLabels[locale].search,
    contexts: ["selection"],
  });

  for (const engine of searchEngines) {
    await createContextMenuItem({
      id: `${SEARCH_ENGINE_MENU_ID_PREFIX}${encodeURIComponent(engine.id)}`,
      parentId: SEARCH_MENU_ID,
      title:
        engine.id === BROWSER_DEFAULT_ENGINE_ID
          ? menuLabels[locale].browserDefault
          : engine.name,
      contexts: ["selection"],
    });
  }
}

async function searchSelectedText(engineId: string, selectionText: string) {
  const settings = await chromeStorage.read(searchStorage);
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
