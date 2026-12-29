import type { RinD1Database } from "@openrin/contracts";
import { Router, type RouterContext } from "@openrin/contracts/router";
import type { ServerEnv } from "@openrin/server";
import { requirePermission } from "@openrin/server/auth";
import { skipD1Bookmark } from "@openrin/server/d1-session";
import {
  AppError,
  isD1ReadOnlyOrQuotaError,
  localizedErrorPayload,
  validateJson,
} from "@openrin/server/errors";
import { registerShowcaseServerErrors } from "../i18n/errors.ts";
import {
  type CreateShowcaseProductInput,
  CreateShowcaseProductSchema,
  type UpdateShowcaseHomeSettingsInput,
  UpdateShowcaseHomeSettingsSchema,
  type UpdateShowcaseProductInput,
  UpdateShowcaseProductSchema,
  type UpdateShowcaseStatusInput,
  UpdateShowcaseStatusSchema,
} from "../lib/schemas.ts";
import {
  ADMIN_PAGE_SIZE,
  MAX_ADMIN_PAGE_SIZE,
  SHOWCASE_CACHE_SCOPE,
  type ShowcaseStatus,
} from "../lib/types.ts";
import { ensureShowcaseTables, withShowcaseReadFallback } from "../migrations.ts";
import {
  createShowcaseProduct,
  deleteShowcaseProduct,
  listShowcaseProducts,
  updateShowcaseProduct,
  updateShowcaseProductStatus,
} from "./repository.ts";
import { readShowcaseHomeSettings, writeShowcaseHomeSettings } from "./settings.ts";

function parseProductId(raw: string | undefined): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError("BAD_REQUEST", 400, "showcase.invalidId");
  }
  return num;
}

function parseStatusFilter(raw: string | undefined): ShowcaseStatus | null {
  if (raw === "published" || raw === "draft") return raw;
  return null;
}

function isUniqueConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed/i.test(msg);
}

async function d1QuotaResponse(c: RouterContext<ServerEnv>) {
  skipD1Bookmark(c);
  c.header("Cache-Control", "no-store");
  c.header("X-Rin-Degraded", "d1-write-quota");
  return c.json(
    await localizedErrorPayload(c, "SERVICE_UNAVAILABLE", "common.d1QuotaExceeded"),
    503,
  );
}

function handleQuotaError(err: unknown, context: string, c: RouterContext<ServerEnv>) {
  if (!(err instanceof AppError) && isD1ReadOnlyOrQuotaError(err)) {
    console.warn(`[showcase] ${context} degraded due to D1 quota/read-only:`, err);
    return d1QuotaResponse(c);
  }
  throw err;
}

export async function resolveProductMutationCacheScope(
  db: RinD1Database,
  affectedSlugs: readonly string[],
): Promise<"full" | typeof SHOWCASE_CACHE_SCOPE> {
  const settings = await readShowcaseHomeSettings(db);
  if (settings.mode === "gallery") return "full";
  if (
    settings.mode === "product" &&
    settings.productSlug &&
    affectedSlugs.includes(settings.productSlug)
  ) {
    return "full";
  }
  return SHOWCASE_CACHE_SCOPE;
}

export function createShowcaseAdminRoutes(getDb: () => RinD1Database) {
  registerShowcaseServerErrors();
  const app = new Router<ServerEnv>();
  app.use("*", requirePermission("site:manage"));

  app.get("/products", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    const page = Number(c.req.query("page") ?? "1") || 1;
    const pageSize = Number(c.req.query("pageSize") ?? String(ADMIN_PAGE_SIZE)) || ADMIN_PAGE_SIZE;
    const status = parseStatusFilter(c.req.query("status"));
    const query = c.req.query("q") ?? "";
    const result = await withShowcaseReadFallback(
      () => listShowcaseProducts(db, { page, pageSize, status, query }),
      {
        items: [],
        total: 0,
        page: Math.max(1, Math.floor(page)),
        pageSize: Math.min(MAX_ADMIN_PAGE_SIZE, Math.max(1, Math.floor(pageSize))),
      },
    );
    return c.json(result);
  });

  app.post(
    "/products",
    validateJson(CreateShowcaseProductSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
      try {
        await ensureShowcaseTables(db);
        const input = c.req.valid<CreateShowcaseProductInput>("json");
        let created: Awaited<ReturnType<typeof createShowcaseProduct>>;
        try {
          created = await createShowcaseProduct(db, input);
        } catch (err) {
          if (isUniqueConstraintError(err)) {
            throw new AppError("CONFLICT", 409, "showcase.duplicateSlug");
          }
          throw err;
        }
        return c.json({ item: created }, 201);
      } catch (err) {
        return handleQuotaError(err, "POST /products", c);
      }
    },
  );

  app.patch(
    "/products/:id",
    validateJson(UpdateShowcaseProductSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
      try {
        await ensureShowcaseTables(db);
        const id = parseProductId(c.req.param("id"));
        const input = c.req.valid<UpdateShowcaseProductInput>("json");
        let updated: Awaited<ReturnType<typeof updateShowcaseProduct>>;
        try {
          updated = await updateShowcaseProduct(db, id, input);
        } catch (err) {
          if (isUniqueConstraintError(err)) {
            throw new AppError("CONFLICT", 409, "showcase.duplicateSlug");
          }
          throw err;
        }
        if (!updated) throw new AppError("NOT_FOUND", 404, "showcase.notFound");
        return c.json({ item: updated.item });
      } catch (err) {
        return handleQuotaError(err, "PATCH /products/:id", c);
      }
    },
  );

  app.patch(
    "/products/:id/status",
    validateJson(UpdateShowcaseStatusSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
      try {
        await ensureShowcaseTables(db);
        const id = parseProductId(c.req.param("id"));
        const input = c.req.valid<UpdateShowcaseStatusInput>("json");
        const updated = await updateShowcaseProductStatus(db, id, input.status);
        if (!updated) throw new AppError("NOT_FOUND", 404, "showcase.notFound");
        return c.json({ item: updated });
      } catch (err) {
        return handleQuotaError(err, "PATCH /products/:id/status", c);
      }
    },
  );

  app.delete("/products/:id", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    try {
      await ensureShowcaseTables(db);
      const id = parseProductId(c.req.param("id"));
      const deleted = await deleteShowcaseProduct(db, id);
      if (!deleted) throw new AppError("NOT_FOUND", 404, "showcase.notFound");
      return c.json({ ok: true });
    } catch (err) {
      return handleQuotaError(err, "DELETE /products/:id", c);
    }
  });

  app.get("/settings", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    const settings = await readShowcaseHomeSettings(db);
    return c.json({ settings });
  });

  app.patch(
    "/settings",
    validateJson(UpdateShowcaseHomeSettingsSchema, "showcase.invalidSettings"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
      const patch = c.req.valid<UpdateShowcaseHomeSettingsInput>("json");
      try {
        const { settings } = await writeShowcaseHomeSettings(db, patch);
        return c.json({ settings });
      } catch (err) {
        return handleQuotaError(err, "PATCH /settings", c);
      }
    },
  );

  return app;
}
