import type { RinD1Database } from "@openrin/contracts";
import { renderSafeShowcaseMarkdown } from "../lib/markdown.ts";
import type { CreateShowcaseProductInput, UpdateShowcaseProductInput } from "../lib/schemas.ts";
import {
  MAX_TAG_LENGTH,
  MAX_TAGS,
  type ShowcaseProductDTO,
  type ShowcaseStatus,
} from "../lib/types.ts";
import {
  getShowcaseProductById,
  type ShowcaseProductRow,
  toShowcaseProductDto,
} from "./repository.ts";

function sanitizeTags(tags: readonly string[] | undefined): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const clean = tag.trim().slice(0, MAX_TAG_LENGTH);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

export async function createShowcaseProduct(
  db: RinD1Database,
  input: CreateShowcaseProductInput,
): Promise<ShowcaseProductDTO> {
  const now = new Date().toISOString();
  const bodyMd = input.bodyMd ?? "";
  const bodyHtml = await renderSafeShowcaseMarkdown(bodyMd);
  const status: ShowcaseStatus = input.status === "published" ? "published" : "draft";
  const includeInFeed = input.includeInFeed === false ? 0 : 1;

  const row = await db
    .prepare(
      `INSERT INTO showcase_products (
         slug, name, tagline, icon_url, version, category,
         tags_json, platforms_json, screenshots_json, features_json,
         body_md, body_html, status, include_in_feed, sort_order,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id, slug, name, tagline, icon_url, version, category, tags_json, platforms_json, screenshots_json, features_json, body_md, body_html, status, include_in_feed, sort_order, created_at, updated_at`,
    )
    .bind(
      input.slug.trim(),
      input.name.trim(),
      (input.tagline ?? "").trim(),
      (input.iconUrl ?? "").trim(),
      (input.version ?? "").trim(),
      (input.category ?? "").trim(),
      JSON.stringify(sanitizeTags(input.tags)),
      JSON.stringify(input.platforms ?? []),
      JSON.stringify(input.screenshots ?? []),
      JSON.stringify(input.features ?? []),
      bodyMd,
      bodyHtml,
      status,
      includeInFeed,
      input.sortOrder ?? 0,
      now,
      now,
    )
    .first<ShowcaseProductRow>();

  if (!row) {
    throw new Error("Failed to insert showcase product");
  }
  return toShowcaseProductDto(row);
}

export async function updateShowcaseProduct(
  db: RinD1Database,
  id: number,
  input: UpdateShowcaseProductInput,
): Promise<{ item: ShowcaseProductDTO; previousSlug: string } | null> {
  const existing = await getShowcaseProductById(db, id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextBodyMd = input.bodyMd !== undefined ? input.bodyMd : existing.bodyMd;
  const nextBodyHtml =
    input.bodyMd !== undefined ? await renderSafeShowcaseMarkdown(nextBodyMd) : existing.bodyHtml;
  const nextStatus: ShowcaseStatus = input.status ?? existing.status;
  const nextIncludeInFeed =
    input.includeInFeed !== undefined
      ? input.includeInFeed
        ? 1
        : 0
      : existing.includeInFeed
        ? 1
        : 0;

  const row = await db
    .prepare(
      `UPDATE showcase_products
       SET slug = ?, name = ?, tagline = ?, icon_url = ?, version = ?, category = ?,
           tags_json = ?, platforms_json = ?, screenshots_json = ?, features_json = ?,
           body_md = ?, body_html = ?, status = ?, include_in_feed = ?, sort_order = ?,
           updated_at = ?
       WHERE id = ?
       RETURNING id, slug, name, tagline, icon_url, version, category, tags_json, platforms_json, screenshots_json, features_json, body_md, body_html, status, include_in_feed, sort_order, created_at, updated_at`,
    )
    .bind(
      input.slug !== undefined ? input.slug.trim() : existing.slug,
      input.name !== undefined ? input.name.trim() : existing.name,
      input.tagline !== undefined ? input.tagline.trim() : existing.tagline,
      input.iconUrl !== undefined ? input.iconUrl.trim() : existing.iconUrl,
      input.version !== undefined ? input.version.trim() : existing.version,
      input.category !== undefined ? input.category.trim() : existing.category,
      JSON.stringify(input.tags !== undefined ? sanitizeTags(input.tags) : existing.tags),
      JSON.stringify(input.platforms !== undefined ? input.platforms : existing.platforms),
      JSON.stringify(input.screenshots !== undefined ? input.screenshots : existing.screenshots),
      JSON.stringify(input.features !== undefined ? input.features : existing.features),
      nextBodyMd,
      nextBodyHtml,
      nextStatus,
      nextIncludeInFeed,
      input.sortOrder !== undefined ? input.sortOrder : existing.sortOrder,
      now,
      id,
    )
    .first<ShowcaseProductRow>();

  return row ? { item: toShowcaseProductDto(row), previousSlug: existing.slug } : null;
}

export async function updateShowcaseProductStatus(
  db: RinD1Database,
  id: number,
  status: ShowcaseStatus,
): Promise<ShowcaseProductDTO | null> {
  const now = new Date().toISOString();
  const row = await db
    .prepare(
      `UPDATE showcase_products
       SET status = ?, updated_at = ?
       WHERE id = ?
       RETURNING id, slug, name, tagline, icon_url, version, category, tags_json, platforms_json, screenshots_json, features_json, body_md, body_html, status, include_in_feed, sort_order, created_at, updated_at`,
    )
    .bind(status, now, id)
    .first<ShowcaseProductRow>();
  return row ? toShowcaseProductDto(row) : null;
}

export async function deleteShowcaseProduct(
  db: RinD1Database,
  id: number,
): Promise<{ slug: string } | null> {
  const row = await db
    .prepare("DELETE FROM showcase_products WHERE id = ? RETURNING slug")
    .bind(id)
    .first<{ slug: string }>();
  return row ? { slug: row.slug } : null;
}
