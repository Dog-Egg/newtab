import { STORAGE_KEYS } from "../../storage/keys";
import { storage } from "../../storage/storage";
import { settingsSchema } from "./schema";

export const settingsStorage = storage.define({
  key: STORAGE_KEYS.settings,
  storage: { extension: "local", web: "sessionStorage" },
  parse: settingsSchema.parse,
});
