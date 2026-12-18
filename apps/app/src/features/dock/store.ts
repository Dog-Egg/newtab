import { platform } from "@platform";
import * as z from "zod/mini";
import { create } from "zustand";
import { STORAGE_KEYS } from "../../storage/keys";

export const dockModes = ["frequent", "recent", "off"] as const;
export type DockMode = (typeof dockModes)[number];

const schema = z.catch(z.object({ mode: z.enum(dockModes) }), {
  mode: "frequent",
});
const storage = platform.preferencesStorage;
const key = STORAGE_KEYS.dockSettings;
const initial = await storage.read(key).catch((error: unknown) => {
  console.error("Failed to read dock settings", error);
});

export const useDockStore = create<{
  mode: DockMode;
  setMode: (mode: DockMode) => void;
}>()((set) => ({
  ...schema.parse(initial),
  setMode: (mode) => {
    set({ mode });
    void storage.write(key, { mode }).catch((error: unknown) => {
      console.error("Failed to save dock settings", error);
    });
  },
}));

storage.subscribe(key, (value) => useDockStore.setState(schema.parse(value)));
