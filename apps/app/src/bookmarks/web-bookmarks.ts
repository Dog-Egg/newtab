import { updateBookmarkUsage } from "./bookmark-usage";
import { defineStorage, webStorage } from "@project/storage/adapters";
import { subscribeMany } from "@project/storage";
import { STORAGE_KEYS } from "../storage/keys";
import i18n from "../i18n";
import type { Platform } from "../platform/types";
import { findBookmarkPath, type BrowserBookmarkNode } from "./bookmark-tree";
import { browserBookmarkTreeSchema } from "./schema";
import {
  createWebDefaultBookmarkTree,
  localizeWebDefaultBookmarkTree,
} from "./web-default-bookmarks";

const webBookmarksStorage = defineStorage({
  adapter: webStorage("sessionStorage"),
  key: STORAGE_KEYS.webBookmarks,
  parse: browserBookmarkTreeSchema.parse,
});

function localizeTree(tree: BrowserBookmarkNode[]) {
  return tree.length > 0
    ? localizeWebDefaultBookmarkTree(tree)
    : createWebDefaultBookmarkTree();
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

async function saveBookmark(
  id: string,
  edit: (tree: BrowserBookmarkNode[]) => BrowserBookmarkNode[],
) {
  const saved = await webBookmarksStorage.set((stored) => {
    const next = edit(localizeTree(stored));
    // 目标目录失效时，不能把移除了原节点的书签树写回。
    return findBookmarkPath(next, id) ? next : undefined;
  });
  const node = saved && findBookmarkPath(saved, id)?.at(-1);
  if (!node) throw new Error(`Web bookmark not found: ${id}`);
  return node;
}

export const webBookmarkUsage: Platform["bookmarkUsage"] = {
  record: (bookmarkId) => updateBookmarkUsage(webBookmarks.read, bookmarkId),
};

export const webBookmarks: Platform["bookmarks"] = {
  read: async () => localizeTree(await webBookmarksStorage.get()),
  create: ({ parentId, title, url, index }) => {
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
    return saveBookmark(node.id, (tree) =>
      insertIntoFolder(tree, parentId, node, index),
    );
  },
  update: (id, changes) =>
    saveBookmark(id, (tree) =>
      mapTree(tree, (node) =>
        node.id === id ? { ...node, ...changes } : node,
      ),
    ),
  move: (id, { parentId, index }) =>
    saveBookmark(id, (tree) => {
      const { tree: remaining, removed } = removeFromTree(tree, id);
      if (!removed) throw new Error(`Web bookmark not found: ${id}`);
      return insertIntoFolder(remaining, parentId, removed, index);
    }),
  remove: async (id) => {
    const tree = await webBookmarksStorage.set(
      (stored) => removeFromTree(localizeTree(stored), id).tree,
    );
    if (tree) await updateBookmarkUsage(() => tree);
  },
  subscribe: (onChange) => {
    const unsubscribe = subscribeMany([webBookmarksStorage], onChange);
    i18n.on("languageChanged", onChange);
    return () => {
      i18n.off("languageChanged", onChange);
      unsubscribe();
    };
  },
};
