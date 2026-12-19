import { z } from "astro/zod";
import projectConfig from "../../../../project.config.json" with { type: "json" };

import { scenes } from "./route-utils.mjs";

const text = z.string().trim().min(1);
const productText = text
  .includes("{product}")
  .transform((value) =>
    value.replaceAll("{product}", projectConfig.product.name),
  );
const copySchema = z.object({
  marqueeDescription: productText,
  smallDescription: productText,
  canvasLabel: productText,
  label: text,
  headline: z.object({ first: text, second: text }),
  supporting: text,
  features: z.array(text).length(3),
  previewTitle: productText,
  tabTitle: text,
  searchPlaceholder: text,
  scenes: z.record(
    z.enum(scenes.map(({ name }) => name)),
    z.object({ label: text, headline: text }),
  ),
});

function parseCopy(locale: string, data: unknown) {
  const result = copySchema.safeParse(data);
  if (!result.success) {
    throw new Error(
      `商店物料翻译不完整 (${locale}.json)\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

const files = import.meta.glob("./locales/*.json", {
  eager: true,
  import: "default",
});
const translations = new Map(
  Object.entries(files).map(([path, data]) => {
    const locale = path.slice("./locales/".length, -".json".length);
    return [locale, parseCopy(locale, data)];
  }),
);

export const locales = [...translations.keys()];

export function getCopy(locale: string) {
  const copy = translations.get(locale);
  if (!copy) throw new Error(`找不到商店物料翻译 ${locale}`);
  return copy;
}
