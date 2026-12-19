import { globSync } from "node:fs";

export const STORE_ASSET_ROUTE_PREFIX = "/__store-assets";

export const scenes = [
  { id: "1", name: "quick-access" },
  { id: "2", name: "search-suggestions", searchQuery: "b" },
];

/** @param {string[]} locales */
export function getPromoPaths(locales) {
  return locales.map((locale) => ({ params: { locale } }));
}

/** @param {string[]} locales */
export function getScreenshotPaths(locales) {
  return locales.flatMap((locale) =>
    scenes.map(({ id, name, searchQuery }) => ({
      params: { locale, scene: id },
      props: { scene: name, searchQuery },
    })),
  );
}

const templates = [
  { path: "promo-marquee/[locale]", paths: getPromoPaths },
  { path: "promo-small/[locale]", paths: getPromoPaths },
  { path: "screenshot/[locale]/[scene]", paths: getScreenshotPaths },
];

export function getStoreAssetRoutes() {
  return templates.map(({ path }) => ({
    pattern: `${STORE_ASSET_ROUTE_PREFIX}/${path}`,
    entrypoint: new URL(`./routes/${path}.astro`, import.meta.url),
  }));
}

export function getStoreAssets() {
  const directory = new URL("./locales/", import.meta.url);
  const locales = globSync("*.json", { cwd: directory })
    .sort()
    .map((file) => file.slice(0, -5));
  return templates.flatMap(({ path, paths }) =>
    paths(locales).map(({ params }) => ({
      locale: params.locale,
      route: `${STORE_ASSET_ROUTE_PREFIX}/${path.replace(/\[(\w+)\]/g, (_, key) => params[key])}`,
    })),
  );
}
