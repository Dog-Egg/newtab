import { STORAGE_KEYS } from "../../storage/keys";
import { storage } from "../../storage/storage";
import { searchEngineSettingsSchema } from "./schema";

export const searchStorage = storage.define({
  key: STORAGE_KEYS.searchEngineSettings,
  storage: { extension: "local", web: "sessionStorage" },
  parse: searchEngineSettingsSchema.parse,
});
