import { usageStorage, updateBookmarkUsage } from "./bookmark-usage";
import { webLocalStorage, webSessionStorage } from "../platform/web-storage";
import { STORAGE_KEYS } from "../storage/keys";
import i18n from "../i18n";
import type { Platform } from "../platform/types";
import type { BrowserBookmarkNode } from "./bookmark-tree";
import { browserBookmarkTreeSchema } from "./schema";
import {
  createWebDefaultBookmarkTree,
  localizeWebDefaultBookmarkTree,
} from "./web-default-bookmarks";

function readStoredWebBookmarks() {
  const tree = browserBookmarkTreeSchema.parse(
    webSessionStorage.read(STORAGE_KEYS.webBookmarks),
  );
  return tree.length > 0
    ? localizeWebDefaultBookmarkTree(tree)
    : createWebDefaultBookmarkTree();
}

function saveStoredWebBookmarks(tree: BrowserBookmarkNode[]) {
  webSessionStorage.write(STORAGE_KEYS.webBookmarks, tree);
}

function mapTree(
  nodes: BrowserBookmarkNode[],
  update: (node: BrowserBookmarkNode) => BrowserBookmarkNode,
): BrowserBookmarkNode[] {
  return nodes.map((node) => {
    const withChildren =
      node.type === "folder"
        ? { ...node, children: mapTree(node.children, update) }
        : node;
    return update(withChildren);
  });
}

function insertIntoFolder(
  nodes: BrowserBookmarkNode[],
  parentId: string,
  inserted: BrowserBookmarkNode,
  requestedIndex?: number,
): BrowserBookmarkNode[] {
  return mapTree(nodes, (node) => {
    if (node.type !== "folder" || node.id !== parentId) return node;
    const index = Math.min(
      Math.max(requestedIndex ?? node.children.length, 0),
      node.children.length,
    );
    const children = [...node.children];
    children.splice(index, 0, { ...inserted, parentId, index });
    return {
      ...node,
      children: children.map((child, childIndex) => ({
        ...child,
        index: childIndex,
      })),
    };
  });
}

function removeFromTree(
  nodes: BrowserBookmarkNode[],
  id: string,
): { tree: BrowserBookmarkNode[]; removed: BrowserBookmarkNode | null } {
  let removed: BrowserBookmarkNode | null = null;
  const tree = nodes.flatMap<BrowserBookmarkNode>((node) => {
    if (node.id === id) {
      removed = node;
      return [];
    }
    if (node.type === "item") return [node];
    const result = removeFromTree(node.children, id);
    if (result.removed) removed = result.removed;
    return [{ ...node, children: result.tree }];
  });
  return { tree, removed };
}

function findNode(
  nodes: BrowserBookmarkNode[],
  id: string,
): BrowserBookmarkNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.type === "folder") {
      const child = findNode(node.children, id);
      if (child) return child;
    }
  }
  return null;
}

function updateUsage(tree: BrowserBookmarkNode[], bookmarkId?: string) {
  const stored = usageStorage.schema.parse(
    webLocalStorage.read(usageStorage.key),
  );
  const next = updateBookmarkUsage(stored, tree, bookmarkId);
  if (next !== stored) webLocalStorage.write(usageStorage.key, next);
}

export const webBookmarkUsage: Platform["bookmarkUsage"] = {
  async record(bookmarkId) {
    updateUsage(readStoredWebBookmarks(), bookmarkId);
  },
};

export const webBookmarks: Platform["bookmarks"] = {
  read: async () => readStoredWebBookmarks(),
  create: async ({ parentId, title, url, index }) => {
    const node: BrowserBookmarkNode =
      typeof url === "string"
        ? {
            type: "item",
            id: `web-bookmark-${window.crypto.randomUUID()}`,
            title,
            url,
            parentId,
            index,
          }
        : {
            type: "folder",
            id: `web-folder-${window.crypto.randomUUID()}`,
            title,
            parentId,
            index,
            children: [],
          };
    saveStoredWebBookmarks(
      insertIntoFolder(readStoredWebBookmarks(), parentId, node, index),
    );
    return node;
  },
  update: async (id, changes) => {
    const tree = readStoredWebBookmarks();
    const current = findNode(tree, id);
    if (!current) throw new Error(`Web bookmark not found: ${id}`);
    const updated = { ...current, ...changes } as BrowserBookmarkNode;
    saveStoredWebBookmarks(
      mapTree(tree, (node) => (node.id === id ? updated : node)),
    );
    return updated;
  },
  move: async (id, { parentId, index }) => {
    const result = removeFromTree(readStoredWebBookmarks(), id);
    if (!result.removed) throw new Error(`Web bookmark not found: ${id}`);
    const moved = { ...result.removed, parentId, index };
    saveStoredWebBookmarks(
      insertIntoFolder(result.tree, parentId, moved, index),
    );
    return moved;
  },
  remove: async (id) => {
    const { tree } = removeFromTree(readStoredWebBookmarks(), id);
    saveStoredWebBookmarks(tree);
    updateUsage(tree);
  },
  subscribe: (onChange) => {
    const unsubscribe = webSessionStorage.subscribe(
      STORAGE_KEYS.webBookmarks,
      onChange,
    );
    i18n.on("languageChanged", onChange);
    return () => {
      i18n.off("languageChanged", onChange);
      unsubscribe();
    };
  },
};
