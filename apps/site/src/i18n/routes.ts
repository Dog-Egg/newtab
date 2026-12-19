const languages = [
  { locale: "en", lang: "en", label: "English", path: "/" },
  { locale: "es", lang: "es", label: "Español", path: "/es/" },
  { locale: "zh", lang: "zh-CN", label: "中文", path: "/zh/" },
] as const;

export type Locale = (typeof languages)[number]["locale"];

export function localizedRoutes(locale: Locale, suffix: "" | "privacy/" = "") {
  const homeUrl = languages.find((entry) => entry.locale === locale)!.path;
  const routes = languages.map((entry) => ({
    ...entry,
    path: entry.path + suffix,
  }));
  return {
    homeUrl,
    pagePath: homeUrl + suffix,
    languageLinks: routes.filter((entry) => entry.locale !== locale),
    alternates: [...routes, { lang: "x-default", path: "/" + suffix }],
  };
}
