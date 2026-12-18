import { platform } from "@platform";
import * as z from "zod/mini";
import { create } from "zustand";
import type { StorageItem } from "../../storage/storage";
import { STORAGE_KEYS } from "../../storage/keys";

export const dockModes = ["frequent", "recent", "off"] as const;
export type DockMode = (typeof dockModes)[number];

const schema = z.catch(z.object({ mode: z.enum(dockModes) }), {
  mode: "frequent",
});
export const dockStorage = {
  key: STORAGE_KEYS.dockSettings,
  storage: { extension: "local", web: "sessionStorage" },
  schema,
} satisfies StorageItem;

export const useDockStore = create<{
  mode: DockMode;
  setMode: (mode: DockMode) => void;
}>()((set) => ({
  ...schema.parse(undefined),
  setMode: (mode) => {
    set({ mode });
    void platform.storage
      .write(dockStorage, { mode })
      .catch((error: unknown) => {
        console.error("Failed to save dock settings", error);
      });
  },
}));
