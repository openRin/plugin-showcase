import type { RinD1Database } from "@openrin/contracts";
import { Router } from "@openrin/contracts/router";
import type { ServerEnv } from "@openrin/server";
import { requirePermission } from "@openrin/server/auth";
import { setCacheScope } from "@openrin/server/cache-scope";
import { AppError, validateJson } from "@openrin/server/errors";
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
import { ADMIN_PAGE_SIZE, SHOWCASE_CACHE_SCOPE, type ShowcaseStatus } from "../lib/types.ts";
import { ensureShowcaseTables } from "../migrations.ts";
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
    await ensureShowcaseTables(db);
    const page = Number(c.req.query("page") ?? "1") || 1;
    const pageSize = Number(c.req.query("pageSize") ?? String(ADMIN_PAGE_SIZE)) || ADMIN_PAGE_SIZE;
    const status = parseStatusFilter(c.req.query("status"));
    const query = c.req.query("q") ?? "";
    const result = await listShowcaseProducts(db, { page, pageSize, status, query });
    return c.json(result);
  });

  app.post(
    "/products",
    validateJson(CreateShowcaseProductSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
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
      setCacheScope(c, await resolveProductMutationCacheScope(db, [created.slug]));
      return c.json({ item: created }, 201);
    },
  );

  app.patch(
    "/products/:id",
    validateJson(UpdateShowcaseProductSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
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
      setCacheScope(
        c,
        await resolveProductMutationCacheScope(db, [updated.previousSlug, updated.item.slug]),
      );
      return c.json({ item: updated.item });
    },
  );

  app.patch(
    "/products/:id/status",
    validateJson(UpdateShowcaseStatusSchema, "showcase.invalidPayload"),
    async (c) => {
      const db = c.get("rawDb") ?? getDb();
      await ensureShowcaseTables(db);
      const id = parseProductId(c.req.param("id"));
      const input = c.req.valid<UpdateShowcaseStatusInput>("json");
      const updated = await updateShowcaseProductStatus(db, id, input.status);
      if (!updated) throw new AppError("NOT_FOUND", 404, "showcase.notFound");
      setCacheScope(c, await resolveProductMutationCacheScope(db, [updated.slug]));
      return c.json({ item: updated });
    },
  );

  app.delete("/products/:id", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    await ensureShowcaseTables(db);
    const id = parseProductId(c.req.param("id"));
    const deleted = await deleteShowcaseProduct(db, id);
    if (!deleted) throw new AppError("NOT_FOUND", 404, "showcase.notFound");
    setCacheScope(c, await resolveProductMutationCacheScope(db, [deleted.slug]));
    return c.json({ ok: true });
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
      const { settings, homeChanged } = await writeShowcaseHomeSettings(db, patch);
      setCacheScope(c, homeChanged ? "full" : SHOWCASE_CACHE_SCOPE);
      return c.json({ settings });
    },
  );

  return app;
}
