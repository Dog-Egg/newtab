import { STORAGE_KEYS } from "../storage/keys";
import { useState, type CSSProperties } from "react";
import * as z from "zod/mini";
import { getFaviconUrl } from "../platform/favicon";
import { SiteIcon, type SiteIconContent } from "../components/SiteIcon";

const LOGO_DEV_API_TOKEN = import.meta.env.VITE_LOGO_DEV_API_TOKEN?.trim();

type SiteIconFromUrlProps = {
  title: string;
  url: string;
  className?: string;
  style?: CSSProperties;
  format?: "png";
};

function getSiteDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function getSiteIconImageUrl(domain: string, format?: string) {
  if (!LOGO_DEV_API_TOKEN || !domain) {
    return null;
  }

  const params = new URLSearchParams({
    token: LOGO_DEV_API_TOKEN,
    fallback: "404",
  });
  if (format) {
    params.append("format", format);
  }

  return (
    `https://img.logo.dev/${encodeURIComponent(domain)}?` + params.toString()
  );
}

function getSiteIconText({ title, url }: { title: string; url: string }) {
  const source = title.trim() || getSiteDomain(url) || url;
  return source.slice(0, 1).toUpperCase();
}

class LogoFailureCache {
  // 存储格式为 { 域名: 失败记录时间 }，有效期统一由 ttl 决定。
  private readonly schema = z.record(z.string(), z.number());
  private readonly ttl = 24 * 60 * 60 * 1000;
  private readonly failedDomains = new Map<string, number>();

  constructor() {
    this.read();
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (event) => {
        if (
          event.storageArea === localStorage &&
          (event.key === STORAGE_KEYS.failedSiteIcons || event.key === null)
        ) {
          this.failedDomains.clear();
          this.read();
        }
      });
    }
  }

  private read() {
    try {
      const stored = this.schema.parse(
        JSON.parse(localStorage.getItem(STORAGE_KEYS.failedSiteIcons) ?? "{}"),
      );
      for (const [domain, failedAt] of Object.entries(stored)) {
        if (!this.isExpired(failedAt)) {
          this.failedDomains.set(domain, failedAt);
        }
      }
    } catch {
      // Invalid or unavailable storage leaves the in-memory cache usable.
    }
  }

  private isExpired(failedAt: number, now = Date.now()) {
    return failedAt > now || now - failedAt >= this.ttl;
  }

  has(domain: string) {
    const failedAt = this.failedDomains.get(domain);
    if (failedAt !== undefined && !this.isExpired(failedAt)) {
      return true;
    }
    this.failedDomains.delete(domain);
    return false;
  }

  add(domain: string) {
    this.read();
    if (this.has(domain)) {
      return;
    }
    const now = Date.now();
    for (const [cachedDomain, failedAt] of this.failedDomains) {
      if (this.isExpired(failedAt, now)) {
        this.failedDomains.delete(cachedDomain);
      }
    }
    this.failedDomains.set(domain, now);

    try {
      localStorage.setItem(
        STORAGE_KEYS.failedSiteIcons,
        JSON.stringify(Object.fromEntries(this.failedDomains)),
      );
    } catch {
      // The in-memory cache still prevents retries when storage is unavailable.
    }
  }
}

const logoFailureCache = new LogoFailureCache();

export function SiteIconFromUrl({
  title,
  url,
  className,
  style,
  format,
}: SiteIconFromUrlProps) {
  const domain = getSiteDomain(url);
  // Logo 失败记录保存在缓存中，此状态仅用于触发重新渲染。
  const [, setLogoFailureCount] = useState(0);
  const [failedFaviconUrl, setFailedFaviconUrl] = useState<string | null>(null);
  const logoUrl = getSiteIconImageUrl(domain, format);
  const useLogo = !!logoUrl && !logoFailureCache.has(domain);
  const faviconUrl = useLogo ? null : getFaviconUrl(url);
  const fallbackUrl = faviconUrl === failedFaviconUrl ? null : faviconUrl;
  const imageUrl = useLogo ? logoUrl : fallbackUrl;
  const content: SiteIconContent = imageUrl
    ? { kind: "image", src: imageUrl, appearance: useLogo ? "cover" : "inset" }
    : { kind: "letter", text: getSiteIconText({ title, url }) };

  return (
    <SiteIcon
      className={className}
      style={style}
      content={content}
      onImageError={(src) => {
        if (useLogo) {
          logoFailureCache.add(domain);
          setLogoFailureCount((count) => count + 1);
        } else {
          setFailedFaviconUrl(src);
        }
      }}
    />
  );
}
