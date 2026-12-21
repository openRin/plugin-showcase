import type { RinD1Database } from "@openrin/contracts";
import {
  ADMIN_PAGE_SIZE,
  MAX_ADMIN_PAGE_SIZE,
  type PaginatedShowcaseResult,
  PUBLIC_LIST_LIMIT,
  parseFeaturesJson,
  parsePlatformsJson,
  parseScreenshotsJson,
  parseTagsJson,
  type ShowcaseProductDTO,
  type ShowcaseStatus,
} from "../lib/types.ts";

export interface ShowcaseProductRow {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  icon_url: string;
  version: string;
  category: string;
  tags_json: string;
  platforms_json: string;
  screenshots_json: string;
  features_json: string;
  body_md: string;
  body_html: string;
  status: string;
  include_in_feed: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export const SHOWCASE_SELECT_COLUMNS =
  "id, slug, name, tagline, icon_url, version, category, tags_json, platforms_json, screenshots_json, features_json, body_md, body_html, status, include_in_feed, sort_order, created_at, updated_at";

export function toShowcaseProductDto(row: ShowcaseProductRow): ShowcaseProductDTO {
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    tagline: row.tagline ?? "",
    iconUrl: row.icon_url ?? "",
    version: row.version ?? "",
    category: row.category ?? "",
    tags: parseTagsJson(row.tags_json),
    platforms: parsePlatformsJson(row.platforms_json),
    screenshots: parseScreenshotsJson(row.screenshots_json),
    features: parseFeaturesJson(row.features_json),
    bodyMd: row.body_md ?? "",
    bodyHtml: row.body_html ?? "",
    status: row.status === "published" ? "published" : "draft",
    includeInFeed: Number(row.include_in_feed) !== 0,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface ListShowcaseOptions {
  page?: number;
  pageSize?: number;
  status?: ShowcaseStatus | null;
  query?: string;
}

export async function listShowcaseProducts(
  db: RinD1Database,
  options: ListShowcaseOptions = {},
): Promise<PaginatedShowcaseResult> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(
    MAX_ADMIN_PAGE_SIZE,
    Math.max(1, Math.floor(options.pageSize ?? ADMIN_PAGE_SIZE)),
  );
  const offset = (page - 1) * pageSize;

  const where: string[] = [];
  const params: unknown[] = [];

  if (options.status === "published" || options.status === "draft") {
    where.push("status = ?");
    params.push(options.status);
  }
  const q = options.query?.trim();
  if (q) {
    where.push("(name LIKE ? OR slug LIKE ? OR category LIKE ? OR tagline LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM showcase_products ${whereSql}`)
    .bind(...params)
    .first<{ total?: number }>();
  const total = Number(countRow?.total ?? 0);

  const listRes = await db
    .prepare(
      `SELECT ${SHOWCASE_SELECT_COLUMNS}
       FROM showcase_products
       ${whereSql}
       ORDER BY sort_order ASC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, pageSize, offset)
    .all<ShowcaseProductRow>();

  return {
    items: (listRes.results ?? []).map(toShowcaseProductDto),
    total,
    page,
    pageSize,
  };
}

export async function listPublishedShowcaseProducts(
  db: RinD1Database,
  limit = PUBLIC_LIST_LIMIT,
): Promise<ShowcaseProductDTO[]> {
  const safeLimit = Math.min(PUBLIC_LIST_LIMIT, Math.max(1, Math.floor(limit)));
  const res = await db
    .prepare(
      `SELECT ${SHOWCASE_SELECT_COLUMNS}
       FROM showcase_products
       WHERE status = 'published'
       ORDER BY sort_order ASC, id DESC
       LIMIT ?`,
    )
    .bind(safeLimit)
    .all<ShowcaseProductRow>();
  return (res.results ?? []).map(toShowcaseProductDto);
}

export async function listFeedShowcaseProducts(
  db: RinD1Database,
  limit = PUBLIC_LIST_LIMIT,
): Promise<ShowcaseProductDTO[]> {
  const safeLimit = Math.min(PUBLIC_LIST_LIMIT, Math.max(1, Math.floor(limit)));
  const res = await db
    .prepare(
      `SELECT ${SHOWCASE_SELECT_COLUMNS}
       FROM showcase_products
       WHERE status = 'published' AND include_in_feed = 1
       ORDER BY sort_order ASC, id DESC
       LIMIT ?`,
    )
    .bind(safeLimit)
    .all<ShowcaseProductRow>();
  return (res.results ?? []).map(toShowcaseProductDto);
}

export async function listPublishedShowcaseSlugs(db: RinD1Database): Promise<string[]> {
  const res = await db
    .prepare(
      `SELECT slug FROM showcase_products WHERE status = 'published' ORDER BY sort_order ASC, id DESC LIMIT ?`,
    )
    .bind(PUBLIC_LIST_LIMIT)
    .all<{ slug: string }>();
  return (res.results ?? []).map((row) => row.slug);
}

export async function getShowcaseProductById(
  db: RinD1Database,
  id: number,
): Promise<ShowcaseProductDTO | null> {
  const row = await db
    .prepare(`SELECT ${SHOWCASE_SELECT_COLUMNS} FROM showcase_products WHERE id = ? LIMIT 1`)
    .bind(id)
    .first<ShowcaseProductRow>();
  return row ? toShowcaseProductDto(row) : null;
}

export async function getShowcaseProductBySlug(
  db: RinD1Database,
  slug: string,
  publishedOnly = false,
): Promise<ShowcaseProductDTO | null> {
  const sql = publishedOnly
    ? `SELECT ${SHOWCASE_SELECT_COLUMNS} FROM showcase_products WHERE slug = ? AND status = 'published' LIMIT 1`
    : `SELECT ${SHOWCASE_SELECT_COLUMNS} FROM showcase_products WHERE slug = ? LIMIT 1`;
  const row = await db.prepare(sql).bind(slug).first<ShowcaseProductRow>();
  return row ? toShowcaseProductDto(row) : null;
}

export {
  createShowcaseProduct,
  deleteShowcaseProduct,
  updateShowcaseProduct,
  updateShowcaseProductStatus,
} from "./repository-write.ts";
