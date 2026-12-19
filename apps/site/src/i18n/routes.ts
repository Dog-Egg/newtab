const languages = [
  {
    locale: "en",
    lang: "en",
    label: "English",
    languageLabel: "Language",
    path: "/",
  },
  {
    locale: "es",
    lang: "es",
    label: "Español",
    languageLabel: "Idioma",
    path: "/es/",
  },
  {
    locale: "zh",
    lang: "zh-CN",
    label: "中文",
    languageLabel: "语言",
    path: "/zh/",
  },
] as const;

export type Locale = (typeof languages)[number]["locale"];

export function localizedRoutes(locale: Locale, suffix: "" | "privacy/" = "") {
  const current = languages.find((entry) => entry.locale === locale)!;
  const homeUrl = current.path;
  const routes = languages.map((entry) => ({
    ...entry,
    path: entry.path + suffix,
  }));
  return {
    homeUrl,
    pagePath: homeUrl + suffix,
    languageLinks: { current, routes },
    alternates: [...routes, { lang: "x-default", path: "/" + suffix }],
  };
}
