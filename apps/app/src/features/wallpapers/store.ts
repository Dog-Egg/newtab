import { create } from "zustand";
import { pickPopularWallpaper } from "./gallery/api";
import {
  getHistoryEntry,
  recordWallpaper,
  type WallpaperHistory,
} from "./history";
import { DEFAULT_WALLPAPER_URL, preloadWallpaper } from "./preload-wallpaper";
import { DEFAULT_OVERLAY_OPACITY, type StoredWallpaper } from "./schema";
import {
  readInitialWallpaper,
  readStoredWallpaper,
  updateStoredWallpaper,
  withRandomWallpaperLock,
} from "./storage";

type ImageInput = "gallery" | "custom";
type HistoryStep = -1 | 1;
type RandomSource = "manual" | "auto";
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
  isAutoSwitching: boolean;
  applyImage: (url: string, input: ImageInput) => void;
  applyRandomImage: () => Promise<void>;
  checkAutoSwitchOnOpen: () => Promise<void>;
  navigateHistory: (step: HistoryStep) => void;
  restoreDefaultWallpaper: () => void;
  setOverlayOpacity: (opacity: number) => void;
  setAutoSwitchInterval: (intervalMs: number | undefined) => Promise<void>;
};

function getNavigationTarget(
  { history, imageApplication }: WallpapersStore,
  step: HistoryStep,
) {
  const index =
    imageApplication?.input === "history" &&
    imageApplication.status === "loading"
      ? imageApplication.index
      : history.index;

  return getHistoryEntry(history, index + step);
}

export function canNavigateHistory(state: WallpapersStore, step: HistoryStep) {
  return getNavigationTarget(state, step) !== null;
}

function scheduleNext(intervalMs: number | undefined) {
  if (intervalMs === undefined) return;
  return {
    intervalMs,
    nextSwitchAt: Math.min(Date.now() + intervalMs, Number.MAX_SAFE_INTEGER),
  };
}

function reportStorageError(error: unknown) {
  console.error("[wallpapers] Failed to save wallpaper settings", error);
}

export async function createWallpapersStore() {
  // Each page keeps the image it opened with, plus its own manual selections.
  const { autoSwitch, ...initialWallpaper } = await readInitialWallpaper();
  let randomRequest: AbortController | undefined;
  let checkedOnOpen = false;
  const store = create<WallpapersStore>()((_set, get) => ({
    wallpaper: initialWallpaper,
    history: { urls: [initialWallpaper.url], index: 0 },
    imageApplication: null,
    autoSwitchInterval: autoSwitch?.intervalMs,
    isAutoSwitching: false,
    applyImage: (url, input) => {
      const { imageApplication } = get();
      if (
        imageApplication?.status === "loading" &&
        imageApplication.input !== "history" &&
        imageApplication.url === url
      ) {
        return;
      }

      selectWallpaper({ url, input });
    },
    applyRandomImage: () => changeRandomWallpaper("manual"),
    checkAutoSwitchOnOpen: async () => {
      if (checkedOnOpen) return;
      checkedOnOpen = true;
      await changeRandomWallpaper("auto");
    },
    navigateHistory: (step) => {
      const target = getNavigationTarget(get(), step);
      if (target) selectWallpaper({ ...target, input: "history" });
    },
    restoreDefaultWallpaper: () => {
      randomRequest?.abort();
      void applyManualWallpaper(
        { url: undefined, overlayOpacity: DEFAULT_OVERLAY_OPACITY },
        recordWallpaper(get().history, undefined),
        "default",
      );
    },
    setOverlayOpacity: (overlayOpacity) => {
      const { wallpaper } = get();
      if (wallpaper.overlayOpacity === overlayOpacity) return;
      store.setState({ wallpaper: { ...wallpaper, overlayOpacity } });
      void updateStoredWallpaper((stored) => {
        if (
          get().wallpaper.overlayOpacity === overlayOpacity &&
          stored.overlayOpacity !== overlayOpacity
        ) {
          return { overlayOpacity };
        }
      }).catch(reportStorageError);
    },
    setAutoSwitchInterval: async (intervalMs) => {
      if (
        intervalMs !== undefined &&
        (!Number.isSafeInteger(intervalMs) || intervalMs <= 0)
      ) {
        return;
      }
      try {
        await updateStoredWallpaper(() => ({
          autoSwitch: scheduleNext(intervalMs),
        }));
        store.setState({ autoSwitchInterval: intervalMs });
      } catch (error) {
        reportStorageError(error);
      }
    },
  }));

  async function changeRandomWallpaper(source: RandomSource) {
    const manual = source === "manual";
    try {
      await withRandomWallpaperLock(async () => {
        const { wallpaper, imageApplication } = store.getState();
        if (manual && isWallpaperChangePending(imageApplication)) return;

        // Check after taking the lock so a just-completed task can advance the plan.
        const stored = manual ? undefined : await readStoredWallpaper();
        const plan = stored?.autoSwitch;
        if (!manual && (!plan || plan.nextSwitchAt > Date.now())) return;

        console.info("[wallpapers] Random switch started", { source });
        const request = new AbortController();
        if (manual) {
          randomRequest = request;
          store.setState({
            imageApplication: { input: "random", status: "picking" },
          });
        } else {
          store.setState({ isAutoSwitching: true });
        }
        try {
          const currentUrl = manual ? wallpaper.url : stored?.url;
          const selected = await pickPopularWallpaper(
            currentUrl ?? DEFAULT_WALLPAPER_URL,
            request.signal,
          ).catch((error: unknown) => {
            if (!request.signal.aborted) {
              console.warn("[wallpapers] Random wallpaper request failed", {
                source,
                error,
              });
            }
            return null;
          });
          if (request.signal.aborted) return;

          if (manual && selected) {
            store.setState({
              imageApplication: {
                input: "random",
                url: selected,
                status: "loading",
              },
            });
          }
          const loaded = selected
            ? await preloadWallpaper(selected, request.signal)
            : false;
          if (request.signal.aborted) return;

          if (selected && !loaded) {
            console.warn("[wallpapers] Random wallpaper preload failed", {
              source,
            });
          }

          if (plan) {
            const saved = await updateStoredWallpaper((latest) => {
              // A manual selection or settings edit may have replaced this plan while the image loaded.
              if (
                latest.autoSwitch?.nextSwitchAt !== plan.nextSwitchAt ||
                latest.autoSwitch.intervalMs !== plan.intervalMs ||
                latest.url !== stored?.url
              )
                return;

              return {
                ...(loaded && selected ? { url: selected } : {}),
                autoSwitch: scheduleNext(plan.intervalMs),
              };
            });
            if (saved?.url) {
              console.info(
                "[wallpapers] Automatic wallpaper saved for the next page load",
                saved.autoSwitch,
              );
            }
          } else if (loaded && selected) {
            await applySelection({ input: "random", url: selected });
          } else {
            store.setState({
              imageApplication: {
                input: "random",
                status: selected === undefined ? "empty" : "error",
              },
            });
          }
        } finally {
          if (manual) randomRequest = undefined;
          else store.setState({ isAutoSwitching: false });
        }
      });
    } catch (error) {
      console.error("[wallpapers] Random switch failed", { source, error });
    }
  }

  function selectWallpaper(selection: WallpaperSelection) {
    randomRequest?.abort();
    if (selection.url === store.getState().wallpaper.url) {
      void applySelection(selection);
      return;
    }

    const application: ImageApplication = { ...selection, status: "loading" };
    store.setState({ imageApplication: application });
    void preloadWallpaper(selection.url ?? DEFAULT_WALLPAPER_URL).then(
      (loaded) => {
        if (store.getState().imageApplication !== application) return;

        if (loaded) void applySelection(selection);
        else {
          console.warn("[wallpapers] Selected wallpaper preload failed", {
            input: selection.input,
          });
          store.setState({
            imageApplication: { ...application, status: "error" },
          });
        }
      },
    );
  }

  function applySelection(selection: WallpaperSelection) {
    const { history } = store.getState();
    const { url } = selection;
    const nextHistory =
      selection.input === "history"
        ? { ...history, index: selection.index }
        : recordWallpaper(history, url);

    return applyManualWallpaper({ url }, nextHistory, selection.input);
  }

  async function applyManualWallpaper(
    update: Pick<VisibleWallpaper, "url"> &
      Partial<Pick<VisibleWallpaper, "overlayOpacity">>,
    history: WallpaperHistory,
    input: WallpaperSelection["input"] | "default",
  ) {
    const { wallpaper } = store.getState();
    store.setState({
      wallpaper: { ...wallpaper, ...update },
      history,
      imageApplication: null,
    });
    const saved = await updateStoredWallpaper((stored) => {
      const urlChanged =
        update.url !== wallpaper.url || update.url !== stored.url;
      if (
        !urlChanged &&
        (update.overlayOpacity ?? stored.overlayOpacity) ===
          stored.overlayOpacity
      ) {
        return;
      }
      return {
        ...update,
        ...(urlChanged
          ? { autoSwitch: scheduleNext(stored.autoSwitch?.intervalMs) }
          : {}),
      };
    }).catch(reportStorageError);
    if (saved) {
      console.info("[wallpapers] Manual wallpaper selection saved", {
        input,
        ...saved.autoSwitch,
      });
    }
  }

  return store;
}

export const useWallpapersStore = await createWallpapersStore();
