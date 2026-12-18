import * as z from "zod/mini";

export const bookmarkUsageMessageSchema = z.object({
  type: z.literal("bookmark-usage:record"),
  bookmarkId: z.string(),
});

export type BookmarkUsageMessage = z.infer<typeof bookmarkUsageMessageSchema>;
