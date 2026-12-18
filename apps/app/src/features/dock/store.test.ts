import { expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "../../storage/keys";
import { useDockStore } from "./store";

const storage = vi.hoisted(() => ({
  read: vi.fn().mockResolvedValue({ mode: "off" }),
  write: vi.fn().mockResolvedValue(undefined),
  subscribe: vi.fn(),
}));

vi.mock("@platform", () => ({ platform: { preferencesStorage: storage } }));

it("restores a hidden dock and follows preference changes without writing back", () => {
  expect(storage.read).toHaveBeenCalledWith(STORAGE_KEYS.dockSettings);
  expect(useDockStore.getState().mode).toBe("off");
  const [key, onChange] = storage.subscribe.mock.calls[0];
  expect(key).toBe(STORAGE_KEYS.dockSettings);
  onChange({ mode: "recent" });
  expect(useDockStore.getState().mode).toBe("recent");
  onChange({ mode: "invalid" });
  expect(useDockStore.getState().mode).toBe("frequent");
  expect(storage.write).not.toHaveBeenCalled();
});
