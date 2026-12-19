export const APP_LOCALES = ["en", "es", "zh-CN"] as const;
export type AppLocale = (typeof APP_LOCALES)[number];

export function getLocaleFromLanguage(language: string): AppLocale {
  const base = language.toLowerCase().split(/[-_]/, 1)[0];
  if (base === "es") return "es";
  return base === "zh" ? "zh-CN" : "en";
}
