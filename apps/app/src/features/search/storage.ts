import { STORAGE_KEYS } from "../../storage/keys";
import type { StorageItem } from "../../storage/storage";
import { searchEngineSettingsSchema } from "./schema";

export const searchStorage = {
  key: STORAGE_KEYS.searchEngineSettings,
  storage: { extension: "local", web: "sessionStorage" },
  schema: searchEngineSettingsSchema,
} satisfies StorageItem;
