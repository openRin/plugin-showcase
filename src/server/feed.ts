import type { RinD1Database } from "@openrin/contracts";
import type { ProductPlatformLink, ShowcaseProductDTO } from "../lib/types.ts";
import { withShowcaseReadFallback } from "../migrations.ts";
import { listFeedShowcaseProducts } from "./repository.ts";
import { readShowcaseHomeSettings, readSiteMetaForFeed } from "./settings.ts";

export const JSON_FEED_CONTENT_TYPE = "application/feed+json; charset=utf-8";
export const JSON_FEED_CACHE_CONTROL = "public, max-age=300";
export const JSON_FEED_CORS_HEADERS: Readonly<Record<string, string>> = {
  "Access-Control-Allow-Origin": "*",
};

export interface ShowcaseJsonFeedItem {
  id: string;
  url: string;
  title: string;
  summary: string;
  image?: string;
  banner_image?: string;
  date_published: string;
  date_modified: string;
  tags?: string[];
  _openrin_product: {
    tagline: string;
    version: string;
    icon: string;
    platforms: ProductPlatformLink[];
  };
}

export interface ShowcaseJsonFeed {
  version: "https://jsonfeed.org/version/1.1";
  title: string;
  description: string;
  home_page_url: string;
  feed_url: string;
  items: ShowcaseJsonFeedItem[];
}

function resolveAbsoluteUrl(origin: string, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${origin}${trimmed}`;
  return "";
}

export function buildShowcaseJsonFeedItem(
  origin: string,
  product: ShowcaseProductDTO,
): ShowcaseJsonFeedItem {
  const url = `${origin}/apps/${encodeURIComponent(product.slug)}`;
  const icon = resolveAbsoluteUrl(origin, product.iconUrl);
  const banner = product.screenshots[0] ? resolveAbsoluteUrl(origin, product.screenshots[0]) : "";
  const item: ShowcaseJsonFeedItem = {
    id: url,
    url,
    title: product.name,
    summary: product.tagline,
    date_published: product.createdAt,
    date_modified: product.updatedAt,
    _openrin_product: {
      tagline: product.tagline,
      version: product.version,
      icon,
      platforms: product.platforms,
    },
  };
  if (icon) item.image = icon;
  if (banner) item.banner_image = banner;
  if (product.tags.length > 0) item.tags = product.tags;
  return item;
}

export async function buildShowcaseJsonFeed(
  db: RinD1Database,
  origin: string,
): Promise<ShowcaseJsonFeed> {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const [products, settings, siteMeta] = await Promise.all([
    withShowcaseReadFallback(() => listFeedShowcaseProducts(db), []),
    readShowcaseHomeSettings(db),
    readSiteMetaForFeed(db),
  ]);

  const title = settings.feedTitle || siteMeta.title || "Apps";
  const description = settings.feedDescription || siteMeta.description || "";

  return {
    version: "https://jsonfeed.org/version/1.1",
    title,
    description,
    home_page_url: `${cleanOrigin}/apps`,
    feed_url: `${cleanOrigin}/api/v1/showcase/feed.json`,
    items: products.map((product) => buildShowcaseJsonFeedItem(cleanOrigin, product)),
  };
}
