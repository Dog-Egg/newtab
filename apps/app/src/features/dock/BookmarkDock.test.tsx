// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initializeBookmarks, useBookmarksStore } from "../../bookmarks/store";
import { dockStorage } from "./store";
import { DockSettings } from "./DockSettings";
import { BookmarkDock } from "./BookmarkDock";
import { BookmarkLink } from "../../shared/BookmarkLink";
import {
  usageStorage,
  recordBookmarkUsage,
  type BookmarkUsage,
} from "../../bookmarks/bookmark-usage";
import type { BrowserBookmarkItem } from "../../bookmarks/bookmark-tree";

const api = vi.hoisted(() => ({
  saveMode: vi.fn().mockResolvedValue(undefined),

  read: vi.fn(),
  record: vi.fn(),
  readTree: vi.fn(),
  subscribeTree: vi.fn(),
}));
vi.mock("@platform", () => ({
  platform: {
    bookmarkUsage: {
      record: api.record,
    },
    bookmarks: { read: api.readTree, subscribe: api.subscribeTree },
  },
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../shared/SiteIconFromUrl", () => ({
  SiteIconFromUrl: () => <span />,
}));
const bookmark: BrowserBookmarkItem = {
  type: "item",
  id: "a",
  title: "Example",
  url: "https://example.com/",
};
let saved: BookmarkUsage;
let disposeBookmarks: (() => void) | undefined;
let onTree: () => void;
let availableWidth: number;
let itemWidth: number;
let gap: number;
let resizeDock: () => void;
const disconnectObserver = vi.fn();
const preventNavigation = (event: Event) => event.preventDefault();
beforeEach(() => {
  document.addEventListener("click", preventNavigation);
  vi.spyOn(window, "open").mockReturnValue(null);
  vi.clearAllMocks();
  availableWidth = 1000;
  itemWidth = 60;
  gap = 20;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return {
        width: this.tagName === "LI" ? itemWidth : availableWidth,
      } as DOMRect;
    },
  );
  const getStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = getStyle(element);
    if (element.tagName === "UL") {
      Object.defineProperty(style, "columnGap", { value: `${gap}px` });
    }
    return style;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resizeDock = callback;
      }
      observe() {}
      disconnect = disconnectObserver;
    },
  );
  saved = usageStorage.parse(undefined);
  vi.spyOn(dockStorage, "set").mockImplementation(api.saveMode);
  api.read.mockImplementation(async () => saved);
  api.subscribeTree.mockImplementation((listener) => {
    onTree = listener;
    return vi.fn();
  });
  api.record.mockImplementation(async (id: string) => {
    saved = recordBookmarkUsage(saved, { id }, Date.now());
    return saved;
  });
});
afterEach(() => {
  document.removeEventListener("click", preventNavigation);
  cleanup();
  disposeBookmarks?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function mount(bookmarks = [bookmark]) {
  disposeBookmarks?.();
  api.readTree.mockResolvedValue(bookmarks);
  disposeBookmarks = initializeBookmarks(api.read());
  return render(
    <>
      <BookmarkLink
        bookmark={bookmark}
        onActivate={({ id }) =>
          useBookmarksStore.getState().recordBookmarkClick(id)
        }
      />
      <BookmarkDock />
    </>,
  );
}

describe("bookmark dock integration", () => {
  it("reveals number hints while Alt is held and clears them on release or focus loss", async () => {
    saved = recordBookmarkUsage(saved, bookmark, 0);
    const view = mount();
    const dock = await screen.findByRole("navigation");
    const hints = () =>
      [...dock.querySelectorAll("kbd")].map((hint) => hint.textContent);
    expect(hints()).toEqual([]);
    fireEvent.keyDown(document.body, {
      key: "Alt",
      code: "AltLeft",
      altKey: true,
    });
    expect(hints()).toEqual(["1"]);
    expect(dock.querySelector("a")?.getAttribute("aria-keyshortcuts")).toBe(
      "Alt+1",
    );
    fireEvent.keyUp(document.body, { key: "Alt", code: "AltLeft" });
    expect(hints()).toEqual([]);
    for (const target of [window, document]) {
      vi.spyOn(document, "hidden", "get").mockReturnValue(target === document);
      fireEvent.keyDown(document.body, { key: "Alt", altKey: true });
      fireEvent(
        target,
        new Event(target === window ? "blur" : "visibilitychange", {
          bubbles: true,
        }),
      );
      expect(hints()).toEqual([]);
    }
    view.unmount();
    fireEvent.keyDown(document.body, { key: "Alt", altKey: true });
    expect(api.record).not.toHaveBeenCalled();
  });

  it("opens only visible shortcuts, maps zero to ten and ignores repeats", async () => {
    const bookmarks = Array.from({ length: 10 }, (_, index) => ({
      ...bookmark,
      id: String(index),
      title: `Bookmark ${index}`,
    }));
    for (const item of bookmarks) saved = recordBookmarkUsage(saved, item, 0);
    mount(bookmarks);
    const dock = await screen.findByRole("navigation");
    fireEvent.keyDown(document.body, { key: "Alt", altKey: true });
    expect(
      [...dock.querySelectorAll("kbd")].map((hint) => hint.textContent),
    ).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
    // Option+1 produces a different character on a Mac keyboard.
    fireEvent.keyDown(document.body, {
      key: "¡",
      code: "Digit1",
      altKey: true,
    });
    fireEvent.keyDown(document.body, {
      key: "º",
      code: "Digit0",
      altKey: true,
    });
    fireEvent.keyDown(document.body, {
      key: "º",
      code: "Digit0",
      altKey: true,
      repeat: true,
    });
    expect(api.record.mock.calls).toEqual([["0"], ["9"]]);
    availableWidth = 220;
    act(() => resizeDock());
    fireEvent.keyDown(document.body, { code: "Digit4", altKey: true });
    fireEvent.keyDown(document.body, { code: "Digit0", altKey: true });
    fireEvent.keyDown(document.body, { code: "Digit3", altKey: true });
    expect(api.record.mock.calls).toEqual([["0"], ["9"], ["2"]]);
  });

  it("leaves editing, composition, other modifiers and cancelled keys alone", async () => {
    saved = recordBookmarkUsage(saved, bookmark, 0);
    const view = mount();
    const dock = await screen.findByRole("navigation");
    const editors = render(
      <>
        <input />
        <textarea />
        <select />
        <div contentEditable tabIndex={0} suppressContentEditableWarning>
          <span>Editable</span>
        </div>
      </>,
    );
    for (const element of editors.container.querySelectorAll(
      "input, textarea, select, [contenteditable]",
    )) {
      if (element.hasAttribute("contenteditable"))
        Object.defineProperty(element, "isContentEditable", { value: true });
      act(() => (element as HTMLElement).focus());
      fireEvent.keyDown(element, { code: "Digit1", altKey: true });
      expect(dock.querySelector("kbd")).toBeNull();
    }
    act(() => (document.activeElement as HTMLElement).blur());
    for (const modifiers of [
      {},
      { altKey: true, ctrlKey: true },
      { altKey: true, metaKey: true },
      { altKey: true, shiftKey: true },
      { altKey: true, isComposing: true },
      { altKey: true, modifierAltGraph: true },
    ])
      fireEvent.keyDown(document.body, { code: "Digit1", ...modifiers });
    const cancelled = new KeyboardEvent("keydown", {
      code: "Digit1",
      altKey: true,
      cancelable: true,
    });
    cancelled.preventDefault();
    fireEvent(document.body, cancelled);
    expect(api.record).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Alt", altKey: true });
    act(() => editors.container.querySelector("input")!.focus());
    expect(dock.querySelector("kbd")).toBeNull();
    view.unmount();
    fireEvent.keyDown(document.body, { code: "Digit1", altKey: true });
    expect(api.record).not.toHaveBeenCalled();
  });

  it("fits a single row to available space, respects scaling and caps at ten", async () => {
    const bookmarks = Array.from({ length: 12 }, (_, i) => ({
      ...bookmark,
      id: String(i).padStart(2, "0"),
      title: `Bookmark ${i}`,
    }));
    for (const item of bookmarks) {
      saved = recordBookmarkUsage(saved, item, 0);
    }
    const view = mount(bookmarks);
    const dock = await screen.findByRole("navigation");
    const titles = () =>
      [...dock.querySelectorAll("a")].map((link) => link.textContent);
    expect(titles()).toEqual(bookmarks.slice(0, 10).map((item) => item.title));

    for (const [width, expectedCount] of [
      [780, 10],
      [779, 9],
      [460, 6],
      [459, 5],
      [780, 10],
    ]) {
      availableWidth = width;
      act(() => resizeDock());
      expect(titles()).toEqual(
        bookmarks.slice(0, expectedCount).map((item) => item.title),
      );
    }

    gap = 12;
    availableWidth = 296; // A 320px viewport after horizontal padding.
    act(() => resizeDock());
    expect(titles()).toHaveLength(4);
    itemWidth = 90; // 1.5x icon scale.
    act(() => resizeDock());
    expect(titles()).toHaveLength(3);
    view.unmount();
    expect(disconnectObserver).toHaveBeenCalled();
  });

  it("still opens the bookmark if usage storage fails", async () => {
    saved = recordBookmarkUsage(saved, bookmark, 0);
    const error = new Error("storage unavailable");
    api.record.mockRejectedValueOnce(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mount();
    const dock = await screen.findByRole("navigation");
    fireEvent.click(dock.querySelector("a")!);
    await waitFor(() =>
      expect(window.open).toHaveBeenCalledExactlyOnceWith(
        bookmark.url,
        "_parent",
        "noreferrer",
      ),
    );
    expect(log).toHaveBeenCalledWith("Failed to record bookmark click", error);
  });

  it("keeps modified clicks and extension links native", async () => {
    saved = recordBookmarkUsage(saved, bookmark, 0);
    mount();
    const dock = await screen.findByRole("navigation");
    const link = dock.querySelector("a")!;
    document.removeEventListener("click", preventNavigation);
    const checkNative = (event: Event) => {
      expect(event.defaultPrevented).toBe(false);
      event.preventDefault();
    };
    document.addEventListener("click", checkNative);
    try {
      fireEvent.click(link, { ctrlKey: true });
      fireEvent.click(link, { metaKey: true });
      vi.stubGlobal("__PLATFORM__", "extension");
      fireEvent.click(link);
      await Promise.resolve();
      expect(api.record).toHaveBeenCalledTimes(3);
      expect(window.open).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener("click", checkNative);
    }
  });

  it("starts hidden, records primary and middle clicks once, and restores persisted ranking", async () => {
    const view = mount();
    await waitFor(() => expect(api.read).toHaveBeenCalled());
    expect(screen.queryByRole("navigation")).toBeNull();
    document.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    });
    fireEvent.click(screen.getByRole("link", { name: "Example" }));
    expect(screen.queryByRole("navigation")).toBeNull();
    view.unmount();
    const reopened = mount();
    const dock = await screen.findByRole("navigation");
    expect(dock.querySelectorAll("a")).toHaveLength(1);
    fireEvent(
      dock.querySelector("a")!,
      new MouseEvent("auxclick", { button: 1, bubbles: true }),
    );
    fireEvent(
      dock.querySelector("a")!,
      new MouseEvent("auxclick", { button: 2, bubbles: true }),
    );
    expect(api.record.mock.calls).toEqual([["a"], ["a"]]);
    expect(saved.entries.a.score).toBeCloseTo(2, 4);
    reopened.unmount();
    mount();
    expect(await screen.findByRole("navigation")).toBeTruthy();
  });

  it("switches ranking and hides the dock without clearing usage", async () => {
    const other = { ...bookmark, id: "b", title: "Other" };
    saved = recordBookmarkUsage(saved, bookmark, 1);
    saved = recordBookmarkUsage(saved, bookmark, 2);
    saved = recordBookmarkUsage(saved, other, 3);
    mount([bookmark, other]);
    render(<DockSettings />);
    const select = screen.getByRole("combobox", { name: "dock.title" });
    const titles = () =>
      [...screen.getByRole("navigation").querySelectorAll("a")].map(
        (link) => link.textContent,
      );
    await screen.findByRole("navigation");
    expect(titles()).toEqual(["Example", "Other"]);
    fireEvent.change(select, { target: { value: "recent" } });
    expect(titles()).toEqual(["Other", "Example"]);
    expect(api.saveMode).toHaveBeenCalledWith({ mode: "recent" });
    fireEvent.change(select, { target: { value: "off" } });
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(api.saveMode).toHaveBeenLastCalledWith({ mode: "off" });
    fireEvent.change(select, { target: { value: "frequent" } });
    expect(titles()).toEqual(["Example", "Other"]);
  });

  it("keeps the current dock order until the app is reopened", async () => {
    const other = { ...bookmark, id: "b", title: "Other" };
    const now = Date.now();
    saved = recordBookmarkUsage(saved, bookmark, now);
    saved = recordBookmarkUsage(saved, bookmark, now);
    saved = recordBookmarkUsage(saved, other, now);
    const view = mount([bookmark, other]);
    const dock = await screen.findByRole("navigation");
    const titles = () =>
      [...dock.querySelectorAll("a")].map((link) => link.textContent);
    expect(titles()).toEqual(["Example", "Other"]);
    for (let i = 0; i < 2; i++) {
      fireEvent(
        dock.querySelectorAll("a")[1],
        new MouseEvent("auxclick", { button: 1, bubbles: true }),
      );
    }
    expect(saved.entries.b.score).toBeCloseTo(3, 4);
    expect(titles()).toEqual(["Example", "Other"]);
    expect(api.read).toHaveBeenCalledTimes(1);
    view.unmount();
    mount([bookmark, other]);
    const nextDock = await screen.findByRole("navigation");
    expect(
      [...nextDock.querySelectorAll("a")].map((link) => link.textContent),
    ).toEqual(["Other", "Example"]);
  });

  it("removes deleted bookmarks from the dock when the browser tree changes", async () => {
    saved = recordBookmarkUsage(saved, bookmark, Date.now());
    mount();
    await screen.findByRole("navigation");
    api.readTree.mockResolvedValue([]);
    await act(async () => onTree());
    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
    expect(api.read).toHaveBeenCalledTimes(1);
  });

  it("does not count an activation cancelled by the caller", async () => {
    const onActivate = vi.fn();
    render(
      <BookmarkLink
        bookmark={bookmark}
        onActivate={onActivate}
        onClick={(event) => event.preventDefault()}
        onAuxClick={(event) => event.preventDefault()}
      />,
    );
    const link = screen.getByRole("link", { name: "Example" });
    fireEvent.click(link);
    fireEvent(
      link,
      new MouseEvent("auxclick", {
        button: 1,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(onActivate).not.toHaveBeenCalled();
  });
});
