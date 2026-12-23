import { platform } from "@platform";
import { create } from "zustand";
import { pickPopularWallpaper } from "./gallery/api";
import {
  getHistoryEntry,
  recordWallpaper,
  type WallpaperHistory,
} from "./history";
import { DEFAULT_WALLPAPER_URL, preloadWallpaper } from "./preload-wallpaper";
import type { StoredWallpaper } from "./schema";
import {
  wallpaperStorage,
  scheduleNext,
  updateStoredWallpaper,
} from "./storage";

type ImageInput = "gallery" | "custom";
type HistoryStep = -1 | 1;
type VisibleWallpaper = Pick<StoredWallpaper, "url" | "overlayOpacity">;

type WallpaperSelection =
  | { input: ImageInput | "random"; url: string }
  | { input: "history"; url: StoredWallpaper["url"]; index: number };

type ImageApplication =
  | (WallpaperSelection & { status: "loading" | "error" })
  | { input: "random"; status: "picking" | "empty" | "error" };

export function isWallpaperChangePending(application: ImageApplication | null) {
  return application?.status === "picking" || application?.status === "loading";
}

type WallpapersStore = {
  wallpaper: VisibleWallpaper;
  history: WallpaperHistory;
  imageApplication: ImageApplication | null;
  autoSwitchInterval: number | undefined;
  applyImage: (url: string, input: ImageInput) => Promise<void>;
  applyRandomImage: () => Promise<void>;
  syncWallpaper: (stored: StoredWallpaper, initial?: boolean) => Promise<void>;
  navigateHistory: (step: HistoryStep) => Promise<void>;
  setOverlayOpacity: (opacity: number) => Promise<void>;
  setAutoSwitchInterval: (intervalMs: number | undefined) => Promise<void>;
};

function getNavigationTarget(
  { history, imageApplication, wallpaper }: WallpapersStore,
  step: HistoryStep,
) {
  if (
    imageApplication?.input === "history" &&
    imageApplication.status === "loading"
  ) {
    return getHistoryEntry(history, imageApplication.index + step);
  }

  // Synced images leave the cursor on the last local selection.
  if (step === -1 && wallpaper.url !== history.urls[history.index]) {
    return getHistoryEntry(history, history.index);
  }
  return getHistoryEntry(history, history.index + step);
}

export function canNavigateHistory(state: WallpapersStore, step: HistoryStep) {
  return getNavigationTarget(state, step) !== null;
}

function wallpaperSnapshot({ autoSwitch, ...wallpaper }: StoredWallpaper) {
  return {
    wallpaper,
    history: { urls: [wallpaper.url], index: 0 },
    autoSwitchInterval: autoSwitch?.intervalMs,
  };
}

export function createWallpapersStore(
  initial = wallpaperStorage.schema.parse(undefined),
) {
  let randomRequest: AbortController | undefined;
  let syncedUrl = initial.url;
  let pendingOpacity: number | undefined;
  const store = create<WallpapersStore>()((_set, get) => ({
    ...wallpaperSnapshot(initial),
    imageApplication: null,
    applyImage: async (url, input) => {
      const { imageApplication } = get();
      if (
        imageApplication?.status === "loading" &&
        imageApplication.input !== "history" &&
        imageApplication.url === url
      ) {
        return;
      }

      return selectWallpaper({ url, input });
    },
    applyRandomImage: async () => {
      const { wallpaper, imageApplication } = get();
      if (isWallpaperChangePending(imageApplication)) return;

      const request = new AbortController();
      randomRequest = request;
      store.setState({
        imageApplication: { input: "random", status: "picking" },
      });
      let url: string | undefined;
      try {
        url = await pickPopularWallpaper(
          wallpaper.url ?? DEFAULT_WALLPAPER_URL,
          request.signal,
        );
      } catch (error) {
        if (request.signal.aborted) return;
        store.setState({
          imageApplication: { input: "random", status: "error" },
        });
        throw error;
      } finally {
        if (randomRequest === request) randomRequest = undefined;
      }
      if (request.signal.aborted) return;
      if (url) return selectWallpaper({ input: "random", url });
      store.setState({
        imageApplication: { input: "random", status: "empty" },
      });
    },
    syncWallpaper: async (stored, initial) => {
      if (initial) {
        syncedUrl = stored.url;
        store.setState(wallpaperSnapshot(stored));
        return;
      }
      const { url, overlayOpacity, autoSwitch } = stored;
      store.setState({
        autoSwitchInterval: autoSwitch?.intervalMs,
        wallpaper: {
          ...get().wallpaper,
          overlayOpacity: pendingOpacity ?? overlayOpacity,
        },
      });
      if (url === syncedUrl) return;
      syncedUrl = url;
      if (url === get().wallpaper.url) return;
      const loaded = await preloadWallpaper(url ?? DEFAULT_WALLPAPER_URL);
      if (!loaded || syncedUrl !== url) return;
      // Only manual selections in this tab own its history and cursor.
      store.setState(({ wallpaper }) => ({ wallpaper: { ...wallpaper, url } }));
    },
    navigateHistory: async (step) => {
      const target = getNavigationTarget(get(), step);
      if (target) return selectWallpaper({ ...target, input: "history" });
    },
    setOverlayOpacity: async (overlayOpacity) => {
      const { wallpaper } = get();
      if (wallpaper.overlayOpacity === overlayOpacity) return;
      store.setState({ wallpaper: { ...wallpaper, overlayOpacity } });
      pendingOpacity = overlayOpacity;
      await updateStoredWallpaper((stored) => {
        if (
          pendingOpacity === overlayOpacity &&
          stored.overlayOpacity !== overlayOpacity
        ) {
          return { overlayOpacity };
        }
      }).finally(() => {
        if (pendingOpacity === overlayOpacity) pendingOpacity = undefined;
      });
    },
    setAutoSwitchInterval: async (intervalMs) => {
      if (
        intervalMs !== undefined &&
        (!Number.isSafeInteger(intervalMs) || intervalMs <= 0)
      ) {
        return;
      }
      store.setState({ autoSwitchInterval: intervalMs });
      await updateStoredWallpaper(() => ({
        autoSwitch: scheduleNext(intervalMs),
      }));
    },
  }));

  async function selectWallpaper(selection: WallpaperSelection) {
    if (selection.input !== "random") randomRequest?.abort();
    if (selection.url === store.getState().wallpaper.url) {
      return applySelection(selection);
    }

    const application: ImageApplication = { ...selection, status: "loading" };
    store.setState({ imageApplication: application });
    const loaded = await preloadWallpaper(
      selection.url ?? DEFAULT_WALLPAPER_URL,
    );
    if (store.getState().imageApplication !== application) return;
    if (loaded) return applySelection(selection);
    store.setState({ imageApplication: { ...application, status: "error" } });
  }

  async function applySelection(selection: WallpaperSelection) {
    const { history, wallpaper } = store.getState();
    const { url } = selection;
    syncedUrl = url;
    const nextHistory =
      selection.input === "history"
        ? { ...history, index: selection.index }
        : recordWallpaper(history, url);

    store.setState({
      wallpaper: { ...wallpaper, url },
      history: nextHistory,
      imageApplication: null,
    });
    await updateStoredWallpaper((stored) => {
      if (url === stored.url && !stored.autoSwitch) return;
      return {
        url,
        autoSwitch:
          platform.storage.platform === "extension"
            ? scheduleNext(stored.autoSwitch?.intervalMs)
            : stored.autoSwitch,
      };
    });
  }

  return store;
}

export const useWallpapersStore = createWallpapersStore();
