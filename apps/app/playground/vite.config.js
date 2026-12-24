import react from "@vitejs/plugin-react";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import appTailwindConfig from "../tailwind.config.js";

export default defineConfig({
  plugins: [react()],
  define: { __PLATFORM__: JSON.stringify("web") },
  cacheDir: "../node_modules/.vite-playground",
  server: { port: 5174 },
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          ...appTailwindConfig,
          content: [
            ...appTailwindConfig.content,
            "./playground/**/*.{html,tsx}",
          ],
        }),
        autoprefixer(),
      ],
    },
  },
});
