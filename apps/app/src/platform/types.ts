import type { AppLocale } from "../i18n/locale";
import type { BrowserBookmarkNode } from "../bookmarks/bookmark-tree";

type Unsubscribe = () => void;

export type Platform = {
  bookmarkUsage: {
    record: (bookmarkId: string) => Promise<void>;
  };
  defaultLocale: AppLocale;
  search: {
    browserSearch?: (text: string) => Promise<void>;
  };
  bookmarks: {
    read: () => Promise<BrowserBookmarkNode[]>;
    create: (bookmark: {
      parentId: string;
      title: string;
      url?: string;
      index?: number;
    }) => Promise<BrowserBookmarkNode>;
    update: (
      id: string,
      changes: { title?: string; url?: string },
    ) => Promise<BrowserBookmarkNode>;
    move: (
      id: string,
      destination: { parentId: string; index?: number },
    ) => Promise<BrowserBookmarkNode>;
    remove: (id: string) => Promise<void>;
    subscribe: (onChange: () => void) => Unsubscribe;
  };
};
