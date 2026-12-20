import type { SupportedLocale } from "@openrin/contracts/lite";
import { buildLocalizedPath, normalizeLocaleTag } from "@openrin/i18n/routing";
import { isValidSlug } from "./types.ts";

const PRODUCT_PATH_RE = /^\/apps\/([^/]+)$/;

export function localizeShowcasePath(
  path: string,
  locale?: string,
  defaultLocale?: string,
): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (!locale || !defaultLocale || locale === defaultLocale) {
    return cleanPath;
  }
  const normalizedLocale = normalizeLocaleTag(locale);
  const normalizedDefault = normalizeLocaleTag(defaultLocale);
  if (normalizedLocale && normalizedDefault) {
    return buildLocalizedPath(cleanPath, normalizedLocale, normalizedDefault);
  }
  if (locale.toLowerCase() === defaultLocale.toLowerCase()) {
    return cleanPath;
  }
  return `/${locale.trim().toLowerCase()}${cleanPath}`;
}

export function matchShowcaseGalleryPath(path: string): Record<string, string> | null {
  if (path === "/apps") return { view: "gallery" };
  return null;
}

export function matchShowcaseProductPath(path: string): Record<string, string> | null {
  const match = PRODUCT_PATH_RE.exec(path);
  if (!match?.[1]) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  if (decoded === "feed.json" || !isValidSlug(decoded)) return null;
  return { slug: decoded };
}

export function matchShowcaseFeedPath(path: string): Record<string, string> | null {
  if (path === "/apps/feed.json") return { feed: "1" };
  return null;
}

export function matchShowcaseHomePath(path: string): Record<string, string> | null {
  if (path === "/") return { home: "1" };
  return null;
}

export function buildShowcaseMirrorPathsForLocales(
  slugs: readonly string[],
  includeHome: boolean,
  locales?: readonly string[],
  defaultLocale = "zh-CN",
): string[] {
  const rawLocales = locales && locales.length > 0 ? locales : [defaultLocale];
  const paths = new Set<string>();
  const normalizedDefault = normalizeLocaleTag(defaultLocale);

  for (const loc of rawLocales) {
    const normalizedLoc = normalizeLocaleTag(loc);
    const build = (p: string): string => {
      if (normalizedLoc && normalizedDefault) {
        return buildLocalizedPath(
          p,
          normalizedLoc as SupportedLocale,
          normalizedDefault as SupportedLocale,
        );
      }
      return localizeShowcasePath(p, loc, defaultLocale);
    };
    if (includeHome) {
      paths.add(build("/"));
    }
    paths.add(build("/apps"));
    for (const slug of slugs) {
      if (isValidSlug(slug)) {
        paths.add(build(`/apps/${slug}`));
      }
    }
  }
  return [...paths];
}
