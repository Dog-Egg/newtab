import { STORAGE_KEYS } from "../../storage/keys";
import type { StorageItem } from "../../storage/storage";
import { settingsSchema } from "./schema";

export const settingsStorage = {
  key: STORAGE_KEYS.settings,
  storage: { extension: "local", web: "sessionStorage" },
  schema: settingsSchema,
} satisfies StorageItem;
