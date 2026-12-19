import { expect, it } from "vitest";
import { getLocaleFromLanguage } from "./locale";
import i18n from ".";
import { settingsSchema } from "../features/settings/schema";

it.each(["es", "es-ES", "es-MX", "ES_ar"])(
  "recognizes Spanish for %s",
  (language) => {
    const locale = getLocaleFromLanguage(language);
    expect(locale).toBe("es");
    expect(settingsSchema.parse({ locale }).locale).toBe("es");
  },
);

it("renders Spanish counts and names", () => {
  const t = i18n.getFixedT("es");
  expect(t("launcher.itemCount", { count: 1 })).toBe("1 elemento");
  expect(t("launcher.itemCount", { count: 2 })).toBe("2 elementos");
  expect(t("search.useEngine", { name: "Bing" })).toBe("Buscar con Bing");
});
