import { v } from "@openrin/contracts";
import type { McpToolDefinition } from "@openrin/plugin-kernel/server";
import { CreateShowcaseProductSchema, UpdateShowcaseProductSchema } from "../lib/schemas.ts";
import { ADMIN_PAGE_SIZE, PRODUCT_PLATFORM_OS_LIST } from "../lib/types.ts";
import { ensureShowcaseTables, withShowcaseReadFallback } from "../migrations.ts";
import {
  createShowcaseProduct,
  deleteShowcaseProduct,
  getShowcaseProductBySlug,
  listShowcaseProducts,
  updateShowcaseProduct,
} from "./repository.ts";
import { resolveProductMutationCacheScope } from "./routes-admin.ts";

export const SHOWCASE_MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "list_showcase_products",
    description: "List showcase products with platform links, screenshots, and publish status.",
    inputSchema: {
      type: "object",
      properties: {
        page: { type: "number", description: "1-based page number (default 1)" },
        pageSize: { type: "number", description: "Items per page (1-50, default 20)" },
        status: {
          type: "string",
          enum: ["published", "draft"],
          description: "Optional status filter",
        },
        q: { type: "string", description: "Optional search query" },
      },
    },
    mutating: false,
    anyPermissions: ["site:manage"],
    async execute(args, ctx) {
      const db = ctx.rawDb ?? ctx.db;
      if (!db) return { data: { error: "Database unavailable" }, isError: true };
      const rawPage = Number(args.page ?? 1);
      const rawSize = Number(args.pageSize ?? ADMIN_PAGE_SIZE);
      const status = args.status === "published" || args.status === "draft" ? args.status : null;
      const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
      const pageSize =
        Number.isFinite(rawSize) && rawSize > 0
          ? Math.min(50, Math.floor(rawSize))
          : ADMIN_PAGE_SIZE;
      const result = await withShowcaseReadFallback(
        () =>
          listShowcaseProducts(db, {
            page,
            pageSize,
            status,
            query: typeof args.q === "string" ? args.q : undefined,
          }),
        { items: [], total: 0, page, pageSize },
      );
      return { data: result };
    },
  },
  {
    name: "upsert_showcase_product",
    description:
      "Create or update a showcase product by id or slug. Validates URLs and sanitizes Markdown.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "Existing product ID to update" },
        slug: { type: "string", description: "URL slug (lowercase letters, numbers, hyphens)" },
        name: { type: "string", description: "Product display name" },
        tagline: { type: "string", description: "One-line tagline" },
        iconUrl: { type: "string", description: "App icon URL" },
        version: { type: "string", description: "Version string (e.g. v1.0.0)" },
        category: { type: "string", description: "Product category" },
        tags: { type: "array", items: { type: "string" } },
        platforms: {
          type: "array",
          items: {
            type: "object",
            required: ["os", "label", "url"],
            properties: {
              os: { type: "string", enum: [...PRODUCT_PLATFORM_OS_LIST] },
              label: { type: "string" },
              url: { type: "string" },
            },
          },
        },
        screenshots: { type: "array", items: { type: "string" } },
        features: {
          type: "array",
          items: {
            type: "object",
            required: ["title", "description"],
            properties: {
              title: { type: "string" },
              description: { type: "string" },
            },
          },
        },
        bodyMd: { type: "string", description: "Markdown details / changelog" },
        status: { type: "string", enum: ["published", "draft"] },
        includeInFeed: { type: "boolean" },
        sortOrder: { type: "number" },
      },
    },
    mutating: true,
    anyPermissions: ["site:manage"],
    async execute(args, ctx) {
      const db = ctx.rawDb ?? ctx.db;
      if (!db) return { data: { error: "Database unavailable" }, isError: true };
      await ensureShowcaseTables(db);

      const rawId = args.id !== undefined ? Number(args.id) : undefined;
      let targetId: number | undefined;
      if (rawId !== undefined) {
        if (!Number.isInteger(rawId) || rawId <= 0) {
          return { data: { error: "Invalid product ID" }, isError: true };
        }
        targetId = rawId;
      } else if (typeof args.slug === "string" && args.slug.trim()) {
        const existing = await getShowcaseProductBySlug(db, args.slug.trim());
        if (existing) targetId = existing.id;
      }

      if (targetId !== undefined) {
        const parsed = v.safeParse(UpdateShowcaseProductSchema, args);
        if (!parsed.success) {
          return { data: { error: parsed.issues[0]?.message ?? "Invalid payload" }, isError: true };
        }
        const updated = await updateShowcaseProduct(db, targetId, parsed.output);
        if (!updated) return { data: { error: "Product not found" }, isError: true };
        const cacheScope = await resolveProductMutationCacheScope(db, [
          updated.previousSlug,
          updated.item.slug,
        ]);
        return { data: { item: updated.item, action: "updated" }, mutated: true, cacheScope };
      }

      const parsed = v.safeParse(CreateShowcaseProductSchema, args);
      if (!parsed.success) {
        return { data: { error: parsed.issues[0]?.message ?? "Invalid payload" }, isError: true };
      }
      const created = await createShowcaseProduct(db, parsed.output);
      const cacheScope = await resolveProductMutationCacheScope(db, [created.slug]);
      return { data: { item: created, action: "created" }, mutated: true, cacheScope };
    },
  },
  {
    name: "delete_showcase_product",
    description: "Delete a showcase product by ID.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "number", description: "Product ID to delete" },
      },
    },
    mutating: true,
    anyPermissions: ["site:manage"],
    async execute(args, ctx) {
      const db = ctx.rawDb ?? ctx.db;
      if (!db) return { data: { error: "Database unavailable" }, isError: true };
      await ensureShowcaseTables(db);
      const id = Number(args.id);
      if (!Number.isInteger(id) || id <= 0) {
        return { data: { error: "Invalid product ID" }, isError: true };
      }
      const deleted = await deleteShowcaseProduct(db, id);
      if (!deleted) return { data: { error: "Product not found" }, isError: true };
      const cacheScope = await resolveProductMutationCacheScope(db, [deleted.slug]);
      return { data: { ok: true, id }, mutated: true, cacheScope };
    },
  },
];
