import * as z from "zod/mini";
import { create } from "zustand";
import { storage } from "../../storage/storage";
import { STORAGE_KEYS } from "../../storage/keys";

export const dockModes = ["frequent", "recent", "off"] as const;
export type DockMode = (typeof dockModes)[number];

const schema = z.catch(z.object({ mode: z.enum(dockModes) }), {
  mode: "frequent",
});
export const dockStorage = storage.define({
  key: STORAGE_KEYS.dockSettings,
  storage: { extension: "local", web: "sessionStorage" },
  parse: schema.parse,
});

export const useDockStore = create<{
  mode: DockMode;
  setMode: (mode: DockMode) => void;
}>()((set) => ({
  ...schema.parse(undefined),
  setMode: (mode) => {
    set({ mode });
    void dockStorage.set({ mode }).catch((error: unknown) => {
      console.error("Failed to save dock settings", error);
    });
  },
}));
