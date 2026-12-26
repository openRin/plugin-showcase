import type { RinD1Database } from "@openrin/contracts";
import { Router } from "@openrin/contracts/router";
import type { ServerEnv } from "@openrin/server";
import { AppError } from "@openrin/server/errors";
import { registerShowcaseServerErrors } from "../i18n/errors.ts";
import { isValidSlug } from "../lib/types.ts";
import { withShowcaseReadFallback } from "../migrations.ts";
import { buildShowcaseJsonFeed, JSON_FEED_CACHE_CONTROL, JSON_FEED_CONTENT_TYPE } from "./feed.ts";
import { getShowcaseProductBySlug, listPublishedShowcaseProducts } from "./repository.ts";

function applyCors(c: { header(name: string, value: string): void }): void {
  c.header("Access-Control-Allow-Origin", "*");
}

export function createShowcasePublicRoutes(getDb: () => RinD1Database) {
  registerShowcaseServerErrors();
  const app = new Router<ServerEnv>();

  app.get("/feed.json", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    const origin = new URL(c.req.url).origin;
    const feed = await buildShowcaseJsonFeed(db, origin);
    applyCors(c);
    c.header("Cache-Control", JSON_FEED_CACHE_CONTROL);
    c.header("Content-Type", JSON_FEED_CONTENT_TYPE);
    return c.body(JSON.stringify(feed, null, 2), 200);
  });

  app.get("/products", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    const items = await withShowcaseReadFallback(() => listPublishedShowcaseProducts(db), []);
    applyCors(c);
    c.header("Cache-Control", "public, max-age=60, s-maxage=300");
    return c.json({ items });
  });

  app.get("/products/:slug", async (c) => {
    const db = c.get("rawDb") ?? getDb();
    const slug = (c.req.param("slug") ?? "").trim();
    if (!isValidSlug(slug)) {
      throw new AppError("BAD_REQUEST", 400, "showcase.invalidSlug");
    }
    const item = await withShowcaseReadFallback(
      () => getShowcaseProductBySlug(db, slug, true),
      null,
    );
    if (!item) {
      throw new AppError("NOT_FOUND", 404, "showcase.notFound");
    }
    applyCors(c);
    c.header("Cache-Control", "public, max-age=60, s-maxage=300");
    return c.json({ item });
  });

  return app;
}
