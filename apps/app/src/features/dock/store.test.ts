import { expect, it, vi } from "vitest";
import { dockStorage, useDockStore } from "./store";

const write = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("@platform", () => ({ platform: { storage: { write } } }));

it("applies validated settings without writing back and saves local edits", () => {
  useDockStore.setState(dockStorage.schema.parse({ mode: "off" }));
  expect(useDockStore.getState().mode).toBe("off");
  useDockStore.setState(dockStorage.schema.parse({ mode: "invalid" }));
  expect(useDockStore.getState().mode).toBe("frequent");
  expect(write).not.toHaveBeenCalled();
  useDockStore.getState().setMode("recent");
  expect(write).toHaveBeenCalledExactlyOnceWith(dockStorage, {
    mode: "recent",
  });
});
