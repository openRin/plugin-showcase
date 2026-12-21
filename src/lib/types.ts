export const SHOWCASE_PLUGIN_ID = "showcase";
export const SHOWCASE_CACHE_SCOPE = "plugin:showcase";
export const SHOWCASE_HOME_SETTING_KEY = "showcase.home";

export const PRODUCT_PLATFORM_OS_LIST = [
  "ios",
  "android",
  "macos",
  "windows",
  "linux",
  "web",
  "github",
  "direct",
] as const;

export type ProductPlatformOs = (typeof PRODUCT_PLATFORM_OS_LIST)[number];
export type ShowcaseStatus = "published" | "draft";
export type ShowcaseHomeMode = "off" | "product" | "gallery";

export const MAX_SLUG_LENGTH = 80;
export const MAX_NAME_LENGTH = 120;
export const MAX_TAGLINE_LENGTH = 240;
export const MAX_VERSION_LENGTH = 48;
export const MAX_CATEGORY_LENGTH = 48;
export const MAX_TAGS = 12;
export const MAX_TAG_LENGTH = 32;
export const MAX_PLATFORMS = 10;
export const MAX_PLATFORM_LABEL_LENGTH = 64;
export const MAX_URL_LENGTH = 2048;
export const MAX_SCREENSHOTS = 8;
export const MAX_FEATURES = 8;
export const MAX_FEATURE_TITLE_LENGTH = 80;
export const MAX_FEATURE_DESC_LENGTH = 320;
export const MAX_BODY_MD_LENGTH = 50000;
export const MAX_FEED_TITLE_LENGTH = 120;
export const MAX_FEED_DESC_LENGTH = 300;
export const ADMIN_PAGE_SIZE = 20;
export const MAX_ADMIN_PAGE_SIZE = 50;
export const PUBLIC_LIST_LIMIT = 100;

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTP_URL_RE = /^https?:\/\//i;
// biome-ignore lint/suspicious/noControlCharactersInRegex: reject control characters and whitespace in URLs
const CONTROL_OR_SPACE_RE = /[\s\x00-\x1f\x7f]/;
const SAFE_RELATIVE_IMAGE_PREFIXES = ["/blob/", "/api/v1/media/"] as const;

export interface ProductPlatformLink {
  os: ProductPlatformOs;
  label: string;
  url: string;
}

export interface ShowcaseFeature {
  title: string;
  description: string;
}

export interface ShowcaseHomeSettings {
  mode: ShowcaseHomeMode;
  productSlug: string;
  feedTitle: string;
  feedDescription: string;
}

export const DEFAULT_SHOWCASE_HOME_SETTINGS: ShowcaseHomeSettings = {
  mode: "off",
  productSlug: "",
  feedTitle: "",
  feedDescription: "",
};

export interface ShowcaseProductDTO {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  iconUrl: string;
  version: string;
  category: string;
  tags: string[];
  platforms: ProductPlatformLink[];
  screenshots: string[];
  features: ShowcaseFeature[];
  bodyMd: string;
  bodyHtml: string;
  status: ShowcaseStatus;
  includeInFeed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedShowcaseResult {
  items: ShowcaseProductDTO[];
  total: number;
  page: number;
  pageSize: number;
}

export function isProductPlatformOs(raw: unknown): raw is ProductPlatformOs {
  return typeof raw === "string" && (PRODUCT_PLATFORM_OS_LIST as readonly string[]).includes(raw);
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
  if (!HTTP_URL_RE.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.username || parsed.password) return false;
    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_URL_LENGTH) return false;
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.includes("..")) {
      return false;
    }
    if (CONTROL_OR_SPACE_RE.test(trimmed)) return false;
    return SAFE_RELATIVE_IMAGE_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
  }
  return isValidHttpUrl(trimmed);
}

export function isValidRequiredImageUrl(raw: string): boolean {
  return raw.trim().length > 0 && isValidImageUrl(raw);
}

export function isValidSlug(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_SLUG_LENGTH && SLUG_RE.test(trimmed);
}

export function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]+/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH);
}

export function parseShowcaseHomeSettings(raw: unknown): ShowcaseHomeSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SHOWCASE_HOME_SETTINGS };
  const obj = raw as Record<string, unknown>;
  const mode: ShowcaseHomeMode =
    obj.mode === "product" || obj.mode === "gallery" ? obj.mode : "off";
  const rawSlug = typeof obj.productSlug === "string" ? obj.productSlug.trim() : "";
  const productSlug = isValidSlug(rawSlug) ? rawSlug : "";
  const feedTitle =
    typeof obj.feedTitle === "string" ? obj.feedTitle.trim().slice(0, MAX_FEED_TITLE_LENGTH) : "";
  const feedDescription =
    typeof obj.feedDescription === "string"
      ? obj.feedDescription.trim().slice(0, MAX_FEED_DESC_LENGTH)
      : "";
  return { mode, productSlug, feedTitle, feedDescription };
}

export function parseTagsJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const clean = item.trim().slice(0, MAX_TAG_LENGTH);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= MAX_TAGS) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function parsePlatformsJson(raw: string | null | undefined): ProductPlatformLink[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ProductPlatformLink[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const os = isProductPlatformOs(obj.os) ? obj.os : "direct";
      const label =
        typeof obj.label === "string" ? obj.label.trim().slice(0, MAX_PLATFORM_LABEL_LENGTH) : "";
      const url = typeof obj.url === "string" ? obj.url.trim() : "";
      if (!label || !isValidHttpUrl(url)) continue;
      out.push({ os, label, url });
      if (out.length >= MAX_PLATFORMS) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function parseScreenshotsJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const clean = item.trim();
      if (!isValidRequiredImageUrl(clean)) continue;
      out.push(clean);
      if (out.length >= MAX_SCREENSHOTS) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function parseFeaturesJson(raw: string | null | undefined): ShowcaseFeature[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ShowcaseFeature[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const title =
        typeof obj.title === "string" ? obj.title.trim().slice(0, MAX_FEATURE_TITLE_LENGTH) : "";
      const description =
        typeof obj.description === "string"
          ? obj.description.trim().slice(0, MAX_FEATURE_DESC_LENGTH)
          : "";
      if (!title) continue;
      out.push({ title, description });
      if (out.length >= MAX_FEATURES) break;
    }
    return out;
  } catch {
    return [];
  }
}
