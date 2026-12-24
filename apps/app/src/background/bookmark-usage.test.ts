import { webStorage } from "@project/storage/adapters";
import { usageStorage } from "../bookmarks/bookmark-usage";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerBookmarkUsage } from "./bookmark-usage";

import type { BrowserBookmarkNode } from "../bookmarks/bookmark-tree";

const storage = vi.hoisted(() => ({
  read: vi.fn(),
  save: vi.fn(),
  tree: vi.fn(),
}));
vi.mock("../platform/chrome-bookmarks", () => ({
  getBookmarkTree: storage.tree,
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("background bookmark usage", () => {
  it("serializes concurrent tab clicks, persists before responding, cleans deletions and recovers after a write failure", async () => {
    const onMessage = { addListener: vi.fn() };
    const onChanged = { addListener: vi.fn() };
    const onRemoved = { addListener: vi.fn() };
    vi.stubGlobal("chrome", {
      runtime: { onMessage },
      bookmarks: { onChanged, onRemoved },
    });
    let saved: unknown;
    let tree: BrowserBookmarkNode[] = [
      { type: "item", id: "a", title: "A", url: "https://a.example/" },
    ];
    const area = webStorage("localStorage");
    vi.spyOn(area, "read").mockImplementation(storage.read);
    vi.spyOn(area, "write").mockImplementation(storage.save);
    storage.read.mockImplementation(async (keys) => {
      expect(keys).toEqual([usageStorage.key]);
      return { [usageStorage.key]: saved };
    });
    storage.save.mockImplementation(async (_key, value) => {
      saved = value;
    });
    storage.tree.mockImplementation(async () => tree);
    vi.spyOn(Date, "now").mockReturnValue(1000);
    registerBookmarkUsage();
    expect(onChanged.addListener).not.toHaveBeenCalled();
    const handler = onMessage.addListener.mock.calls[0][0];
    const sendResponse = vi.fn();
    for (const message of [
      null,
      {},
      { type: "unrelated" },
      { type: "bookmark-usage:read" },
      { type: "bookmark-usage:record" },
      { type: "bookmark-usage:record", bookmarkId: 123 },
    ]) {
      expect(handler(message, {}, sendResponse)).toBeUndefined();
    }
    expect(sendResponse).not.toHaveBeenCalled();
    expect(storage.tree).not.toHaveBeenCalled();
    const request = (type: string, bookmarkId?: string) =>
      new Promise<{
        success?: boolean;
        error?: string;
      }>((resolve) => {
        expect(handler({ type, bookmarkId }, {}, resolve)).toBe(true);
      });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => request("bookmark-usage:record", "a")),
    );
    expect(results).toEqual(
      Array.from({ length: 10 }, () => ({ success: true })),
    );
    expect(saved).toEqual({
      version: 1,
      entries: { a: { score: 10, lastUpdated: 1000 } },
    });
    storage.save.mockRejectedValueOnce(new Error("disk full"));
    expect((await request("bookmark-usage:record", "a")).error).toBe(
      "disk full",
    );
    expect(await request("bookmark-usage:record", "a")).toEqual({
      success: true,
    });
    expect(saved).toMatchObject({ entries: { a: { score: 11 } } });
    tree = [];
    onRemoved.addListener.mock.calls[0][0]();
    await vi.waitFor(() => expect(saved).toEqual({ version: 1, entries: {} }));
  });
});
