import { STORAGE_KEYS, type StorageKey } from "../../storage/keys";
import {
  searchEngineSettingsSchema,
  type StoredSearchEngineSettings,
} from "./schema";

export async function readSearchEngineSettings(
  read: (key: StorageKey) => Promise<unknown>,
) {
  return searchEngineSettingsSchema.parse(
    await read(STORAGE_KEYS.searchEngineSettings),
  );
}

export function writeSearchEngineSettings(
  write: (key: StorageKey, value: unknown) => Promise<void>,
  settings: StoredSearchEngineSettings,
) {
  return write(STORAGE_KEYS.searchEngineSettings, settings);
}
