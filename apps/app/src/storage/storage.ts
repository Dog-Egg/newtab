import { createStorage } from "@project/storage";

export const storage = createStorage({
  platform: __PLATFORM__,
});
