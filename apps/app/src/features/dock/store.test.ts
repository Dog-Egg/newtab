import { expect, it, vi } from "vitest";
import { dockStorage, useDockStore } from "./store";

it("applies validated settings without writing back and saves local edits", () => {
  const write = vi.spyOn(dockStorage, "set").mockResolvedValue(undefined);
  useDockStore.setState(dockStorage.parse({ mode: "off" }));
  expect(useDockStore.getState().mode).toBe("off");
  useDockStore.setState(dockStorage.parse({ mode: "invalid" }));
  expect(useDockStore.getState().mode).toBe("frequent");
  expect(write).not.toHaveBeenCalled();
  useDockStore.getState().setMode("recent");
  expect(write).toHaveBeenCalledExactlyOnceWith({
    mode: "recent",
  });
});
