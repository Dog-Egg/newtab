import {
  chromeStorage,
  webStorage,
  type WebArea,
  type ChromeAreaName,
} from "./adapters.ts";
import { defineStorage, type ItemOptions } from "./storage.ts";

type StorageArea = {
  web: WebArea;
  extension: ChromeAreaName;
};

function detectPlatform() {
  // 普通 Chrome 页面也可能存在全局 chrome 对象。
  const { chrome } = globalThis as { chrome?: { runtime?: { id?: string } } };
  return chrome?.runtime?.id ||
    globalThis.location?.protocol === "chrome-extension:"
    ? "extension"
    : "web";
}

export function createStorage({
  platform = detectPlatform(),
}: { platform?: keyof StorageArea } = {}) {
  if (platform !== "web" && platform !== "extension")
    throw new Error(`Unknown storage platform: ${platform}`);

  return {
    define<T>({
      key,
      parse,
      storage,
    }: ItemOptions<T> & { storage: StorageArea }) {
      if (storage?.web == null || storage.extension == null)
        throw new Error("Both storage.web and storage.extension are required");

      const adapter =
        platform === "web"
          ? webStorage(storage.web)
          : chromeStorage(storage.extension);
      return defineStorage({ key, parse, adapter });
    },
  };
}
