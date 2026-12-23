import { useEffect, useState } from "react";
import clsx from "clsx";
import { DEFAULT_WALLPAPER_URL, preloadWallpaper } from "./preload-wallpaper";
import { useWallpapersStore } from "./store";

export function WallpaperBackground() {
  const { url, overlayOpacity } = useWallpapersStore(
    (state) => state.wallpaper,
  );
  const wallpaperUrl = url ?? DEFAULT_WALLPAPER_URL;
  const [activeUrl, setActiveUrl] = useState<string>();
  const [readyUrl, setReadyUrl] = useState<string>();

  useEffect(() => {
    if (activeUrl === wallpaperUrl) return;

    let canceled = false;
    void preloadWallpaper(wallpaperUrl).then((loaded) => {
      if (canceled) return;
      if (loaded) setReadyUrl(wallpaperUrl);
      else if (!activeUrl && wallpaperUrl !== DEFAULT_WALLPAPER_URL) {
        useWallpapersStore.setState(({ wallpaper }) => ({
          wallpaper: { ...wallpaper, url: undefined },
          history: { urls: [undefined], index: 0 },
        }));
      }
    });
    return () => {
      canceled = true;
    };
  }, [activeUrl, wallpaperUrl]);

  const fadingUrl =
    readyUrl === wallpaperUrl && readyUrl !== activeUrl ? readyUrl : undefined;
  const layers = [activeUrl, fadingUrl].filter((src) => src !== undefined);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {layers.map((src) => {
        const fading = src === fadingUrl;
        return (
          <img
            key={src}
            className={clsx(
              "absolute inset-0 size-full object-cover object-center",
              fading &&
                "animate-fade-in motion-reduce:[animation-duration:0.01ms]",
            )}
            src={src}
            alt=""
            decoding="async"
            onAnimationEnd={fading ? () => setActiveUrl(src) : undefined}
          />
        );
      })}

      <div
        className="absolute inset-0 bg-black transition-opacity duration-200"
        style={{ opacity: overlayOpacity }}
      />
    </div>
  );
}
