import { STORAGE_KEYS } from "../../storage/keys";
import { platform } from "@platform";
import { settingsSchema, type Settings } from "./schema";

export const settingsStorage = {
  read: async () => {
    try {
      return settingsSchema.parse(
        await platform.preferencesStorage.read(STORAGE_KEYS.settings),
      );
    } catch (error: unknown) {
      console.error("Failed to read settings", error);
      return settingsSchema.parse(undefined);
    }
  },
  save: (settings: Settings) =>
    platform.preferencesStorage.write(STORAGE_KEYS.settings, settings),
  subscribe: (onChange: (settings: Settings) => void) =>
    platform.preferencesStorage.subscribe(STORAGE_KEYS.settings, (value) =>
      onChange(settingsSchema.parse(value)),
    ),
};
