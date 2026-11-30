import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_WALLPAPER_URL, preloadWallpaper } from "./preload-wallpaper";
import { useWallpapersStore } from "./store";

type WallpaperRequest = {
  url: string;
};

export function WallpaperBackground() {
  const { url, overlayOpacity } = useWallpapersStore(
    (state) => state.wallpaper,
  );
  const wallpaperUrl = url ?? DEFAULT_WALLPAPER_URL;
  const wallpaperRequest = useMemo<WallpaperRequest>(
    () => ({ url: wallpaperUrl }),
    [wallpaperUrl],
  );
  // 首次渲染直接展示当前壁纸，后续切换时才预加载并淡入。
  const [activeWallpaperUrl, setActiveWallpaperUrl] = useState(wallpaperUrl);
  const [pendingWallpaperRequest, setPendingWallpaperRequest] =
    useState<WallpaperRequest | null>(null);

  useEffect(() => {
    if (activeWallpaperUrl === wallpaperUrl) return;

    let canceled = false;
    void preloadWallpaper(wallpaperUrl).then((loaded) => {
      if (loaded && !canceled) setPendingWallpaperRequest(wallpaperRequest);
    });
    return () => {
      canceled = true;
    };
  }, [activeWallpaperUrl, wallpaperRequest, wallpaperUrl]);

  const completeWallpaperFade = useCallback(() => {
    if (
      !pendingWallpaperRequest ||
      pendingWallpaperRequest !== wallpaperRequest
    ) {
      return;
    }

    setActiveWallpaperUrl(pendingWallpaperRequest.url);
    setPendingWallpaperRequest(null);
  }, [pendingWallpaperRequest, wallpaperRequest]);

  const pendingWallpaperUrl =
    pendingWallpaperRequest === wallpaperRequest ? wallpaperRequest.url : null;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <img
        key={activeWallpaperUrl}
        className="absolute inset-0 size-full object-cover object-center"
        src={activeWallpaperUrl}
        alt=""
        decoding="async"
      />

      {pendingWallpaperUrl && (
        <img
          key={pendingWallpaperUrl}
          className="absolute inset-0 size-full animate-fade-in object-cover object-center motion-reduce:[animation-duration:0.01ms]"
          src={pendingWallpaperUrl}
          alt=""
          decoding="async"
          onAnimationEnd={completeWallpaperFade}
        />
      )}

      <div
        className="absolute inset-0 bg-black transition-opacity duration-200"
        style={{ opacity: overlayOpacity }}
      />
    </div>
  );
}
