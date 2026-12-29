import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { RinD1Database, RinD1PreparedStatement } from "@openrin/contracts";
import { RinPluginManifestSchema, v } from "@openrin/contracts";
import { Router } from "@openrin/contracts/router";
import { SETTING_KEYS } from "@openrin/core";
import { jsx, renderNode } from "@openrin/jsx";
import type { SsrPageDefinition } from "@openrin/plugin-kernel/ssr";
import type { ServerEnv } from "@openrin/server";
import { AppError } from "@openrin/server/errors";
import manifest from "../../rin.plugin.json" with { type: "json" };
import { PLATFORM_ICON_DEFS, PLATFORM_LUCIDE_ICONS } from "../lib/platform-icons.ts";
import { CreateShowcaseProductSchema } from "../lib/schemas.ts";
import {
  isValidHttpUrl,
  isValidImageUrl,
  SHOWCASE_CACHE_SCOPE,
  SHOWCASE_HOME_SETTING_KEY,
  SHOWCASE_PLUGIN_ID,
} from "../lib/types.ts";
import {
  ensureShowcaseTables,
  isMissingShowcaseSchemaError,
  SHOWCASE_MIGRATIONS,
  withShowcaseReadFallback,
  withShowcaseSchema,
} from "../migrations.ts";
import {
  buildShowcaseJsonFeed,
  JSON_FEED_CACHE_CONTROL,
  JSON_FEED_CONTENT_TYPE,
} from "../server/feed.ts";
import { SHOWCASE_MCP_TOOLS } from "../server/mcp-tools.ts";
import {
  createShowcaseProduct,
  deleteShowcaseProduct,
  getShowcaseProductById,
  getShowcaseProductBySlug,
  listShowcaseProducts,
  updateShowcaseProduct,
  updateShowcaseProductStatus,
} from "../server/repository.ts";
import {
  createShowcaseAdminRoutes,
  resolveProductMutationCacheScope,
} from "../server/routes-admin.ts";
import { createShowcasePublicRoutes } from "../server/routes-public.ts";
import { readShowcaseHomeSettings, writeShowcaseHomeSettings } from "../server/settings.ts";
import { showcaseServerPlugin } from "../server.ts";
import { buildShowcaseMirrorPaths, showcaseSsrPlugin } from "../ssr.tsx";

function createSqliteD1(
  withSiteSettings = false,
  readOnly = false,
): {
  db: RinD1Database;
  raw: Database;
  getPrepareCount: () => number;
  resetPrepareCount: () => void;
  getDdlCount: () => number;
  resetDdlCount: () => void;
} {
  const raw = new Database(":memory:");
  if (withSiteSettings) {
    raw.exec(`CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT
    )`);
  }
  let prepareCount = 0;
  let ddlCount = 0;
  const isDdlOrPragma = (sql: string) => /^\s*(?:CREATE|ALTER|DROP|PRAGMA)\b/i.test(sql);

  const assertWritableSql = (sql: string) => {
    if (isDdlOrPragma(sql)) {
      ddlCount += 1;
      if (readOnly) {
        throw new Error(`Unexpected DDL/PRAGMA on read-only D1: ${sql}`);
      }
    }
    if (readOnly && /^\s*(?:INSERT|UPDATE|DELETE|REPLACE)\b/i.test(sql)) {
      throw new Error(`Unexpected write on read-only D1: ${sql}`);
    }
  };

  const makeStmt = (sql: string, params: unknown[] = []): RinD1PreparedStatement => {
    const stmt = {
      bind(...nextParams: unknown[]) {
        return makeStmt(sql, nextParams);
      },
      async first<T = Record<string, unknown>>() {
        const prepared = raw.query(sql);
        const row = prepared.get(...(params as never[])) as T | null | undefined;
        return row ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const prepared = raw.query(sql);
        const isWrite = /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql) && !/\bRETURNING\b/i.test(sql);
        if (isWrite) {
          const info = prepared.run(...(params as never[]));
          return { results: [] as T[], success: true, meta: { changes: info.changes } };
        }
        const results = prepared.all(...(params as never[])) as T[];
        return { results, success: true, meta: {} };
      },
      async run() {
        const prepared = raw.query(sql);
        const isReturning = /\bRETURNING\b/i.test(sql);
        if (isReturning) {
          const results = prepared.all(...(params as never[]));
          return { results, success: true, meta: { changes: results.length } };
        }
        const info = prepared.run(...(params as never[]));
        return { results: [], success: true, meta: { changes: info.changes } };
      },
    };
    return stmt as unknown as RinD1PreparedStatement;
  };

  const db = {
    prepare(sql: string) {
      prepareCount += 1;
      assertWritableSql(sql);
      return makeStmt(sql);
    },
    async batch(statements: RinD1PreparedStatement[]) {
      const results = [];
      for (const s of statements) {
        results.push(await s.all());
      }
      return results;
    },
    async exec(sql: string) {
      assertWritableSql(sql);
      raw.exec(sql);
      return { count: 1, duration: 0 };
    },
  } as unknown as RinD1Database;

  return {
    db,
    raw,
    getPrepareCount: () => prepareCount,
    resetPrepareCount: () => {
      prepareCount = 0;
    },
    getDdlCount: () => ddlCount,
    resetDdlCount: () => {
      ddlCount = 0;
    },
  };
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "__tests__") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...listSourceFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function captureSsrPages(): Map<string, SsrPageDefinition<unknown>> {
  const pages = new Map<string, SsrPageDefinition<unknown>>();
  const fakeSsr = {
    addNavItem: () => () => {},
    addSlot: () => () => {},
    addPage: (def: SsrPageDefinition<unknown>) => {
      pages.set(def.id, def);
      return () => {};
    },
    extendPageBatch: () => () => {},
  };
  showcaseSsrPlugin.apply(
    {
      require: () => fakeSsr,
      onDispose: () => {},
    } as never,
    {} as never,
  );
  return pages;
}

describe("manifest, docs & static guards", () => {
  test("manifest matches manifestVersion 2 contract", () => {
    const parsed = v.safeParse(RinPluginManifestSchema, manifest);
    expect(parsed.success).toBe(true);
    expect(manifest.manifestVersion).toBe(2);
    expect(manifest.id).toBe(SHOWCASE_PLUGIN_ID);
    expect(manifest.defaultEnabled).toBe(true);
    expect(manifest.affectsPublicSite).toBe(true);
    expect("workerRoutes" in manifest).toBe(false);
    expect(manifest.serverCapabilities.routes).toEqual(["/v1/admin/showcase", "/v1/showcase"]);
    expect(manifest.serverCapabilities.publicReadRoutes).toEqual(["/v1/showcase"]);
    expect(Object.keys(manifest.i18n).sort()).toEqual(["en", "ja", "zh-CN", "zh-TW"]);
  });

  test("all non-test source files obey <= 300 line, security, and style guards", () => {
    const srcRoot = resolve(import.meta.dir, "..");
    const files = listSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(20);

    for (const file of files) {
      expect(file.endsWith(".mjs")).toBe(false);
      const content = readFileSync(file, "utf8");
      const lines = content.split("\n").length;
      expect({ file, overLimit: lines > 300 ? lines : 0 }).toEqual({ file, overLimit: 0 });
      expect(content).not.toMatch(/\bfrom\s+["']node:/);
      expect(content).not.toMatch(/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/);
      expect(content).not.toMatch(/@import\s+["']@openrin\/ui\/styles/);
      expect(content).not.toMatch(/border-left\b|border-inline-start\b/);
      expect(content).not.toMatch(/tone\s*=\s*["']info["']/);
    }
  });

  test("bilingual docs have exact H1 parity and pass hygiene guard", () => {
    const root = resolve(import.meta.dir, "../..");
    const zh = readFileSync(join(root, "docs/zh_CN/index.md"), "utf8");
    const en = readFileSync(join(root, "docs/en_US/index.md"), "utf8");
    expect(zh.startsWith("# 产品展示与落地页\n")).toBe(true);
    expect(en.startsWith("# Product Showcase & Landing Pages\n")).toBe(true);
    for (const doc of [zh, en]) {
      expect(doc).not.toMatch(/\b1\.0\.1-(?:alpha\d*|dev\.[0-9a-zA-Z.]+)/);
      expect(doc).not.toMatch(/\bpeace\b/i);
    }
  });

  test("icon definitions cover all supported OS keys", () => {
    expect(Object.keys(PLATFORM_ICON_DEFS).sort()).toEqual([
      "android",
      "github",
      "ios",
      "linux",
      "windows",
    ]);
    expect(Object.keys(PLATFORM_LUCIDE_ICONS).sort()).toEqual(["direct", "macos", "web"]);
  });
});

describe("URL validation & schemas", () => {
  test("validates platform http(s) URLs strictly", () => {
    expect(isValidHttpUrl("https://apps.apple.com/app/id123")).toBe(true);
    expect(isValidHttpUrl("http://example.com/dl")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpUrl("data:text/html,hi")).toBe(false);
    expect(isValidHttpUrl("/blob/app.apk")).toBe(false);
    expect(isValidHttpUrl("https://user:pass@example.com/a")).toBe(false);
  });

  test("validates image URLs strictly", () => {
    expect(isValidImageUrl("")).toBe(true);
    expect(isValidImageUrl("https://cdn.example.com/icon.png")).toBe(true);
    expect(isValidImageUrl("/blob/icon-1.png")).toBe(true);
    expect(isValidImageUrl("/api/v1/media/42")).toBe(true);
    expect(isValidImageUrl("//evil.example/x.png")).toBe(false);
    expect(isValidImageUrl("/blob/../secret")).toBe(false);
    expect(isValidImageUrl("/other/path.png")).toBe(false);
    expect(isValidImageUrl("javascript:alert(1)")).toBe(false);
  });

  test("enforces slug format and array caps", () => {
    expect(
      v.safeParse(CreateShowcaseProductSchema, {
        slug: "Invalid Slug!",
        name: "Bad",
      }).success,
    ).toBe(false);

    expect(
      v.safeParse(CreateShowcaseProductSchema, {
        slug: "too-many-shots",
        name: "Shots",
        screenshots: Array.from({ length: 9 }, (_, i) => `https://cdn.example.com/${i}.png`),
      }).success,
    ).toBe(false);

    expect(
      v.safeParse(CreateShowcaseProductSchema, {
        slug: "too-many-features",
        name: "Features",
        features: Array.from({ length: 9 }, (_, i) => ({ title: `F${i}`, description: "d" })),
      }).success,
    ).toBe(false);

    expect(
      v.safeParse(CreateShowcaseProductSchema, {
        slug: "too-many-platforms",
        name: "Platforms",
        platforms: Array.from({ length: 11 }, (_, i) => ({
          os: "direct",
          label: `P${i}`,
          url: `https://example.com/${i}`,
        })),
      }).success,
    ).toBe(false);
  });
});

describe("repository, XSS sanitization, migrations & JSON Feed 1.1", () => {
  test("migrations are idempotent and CRUD sanitizes markdown", async () => {
    const { db } = createSqliteD1(false);
    expect(SHOWCASE_MIGRATIONS[0]?.name).toBe("0001_init_showcase");
    await ensureShowcaseTables(db);
    await ensureShowcaseTables(db);

    const created = await createShowcaseProduct(db, {
      slug: "pocket-reader",
      name: "Pocket Reader",
      tagline: "Fast edge reader",
      iconUrl: "/blob/pocket.png",
      version: "v1.2.0",
      category: "Reader",
      tags: ["iOS", "macOS", "iOS"],
      platforms: [
        { os: "ios", label: "App Store", url: "https://apps.apple.com/app/id1" },
        { os: "github", label: "GitHub", url: "https://github.com/openRin/pocket" },
      ],
      screenshots: ["/api/v1/media/10", "https://cdn.example.com/shot2.png"],
      features: [{ title: "Offline First", description: "Works without network." }],
      bodyMd:
        '## Hello\n\n<script>alert(1)</script>\n\n<img src=x onerror="alert(2)">\n\n[bad](javascript:alert(3)) and **bold**',
      status: "published",
      includeInFeed: true,
      sortOrder: 1,
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.tags).toEqual(["iOS", "macOS"]);
    expect(created.bodyHtml).not.toContain("<script");
    expect(created.bodyHtml).not.toContain("onerror");
    expect(created.bodyHtml).not.toContain('href="javascript:');
    expect(created.bodyHtml).toContain("<strong>bold</strong>");

    const fetched = await getShowcaseProductById(db, created.id);
    expect(fetched?.slug).toBe("pocket-reader");

    const updated = await updateShowcaseProduct(db, created.id, {
      version: "v1.3.0",
      bodyMd: "### Changelog\n\nImproved speed.",
    });
    expect(updated?.item.version).toBe("v1.3.0");
    expect(updated?.item.bodyHtml).toContain("Improved speed.");

    const toggled = await updateShowcaseProductStatus(db, created.id, "draft");
    expect(toggled?.status).toBe("draft");
    expect(await getShowcaseProductBySlug(db, "pocket-reader", true)).toBeNull();

    const list = await listShowcaseProducts(db, { page: 1, pageSize: 10 });
    expect(list.total).toBe(1);

    const deleted = await deleteShowcaseProduct(db, created.id);
    expect(deleted?.slug).toBe("pocket-reader");
    expect(await getShowcaseProductById(db, created.id)).toBeNull();
  });

  test("JSON Feed 1.1 includes only published + includeInFeed items with _openrin_product", async () => {
    const { db } = createSqliteD1(true);
    await ensureShowcaseTables(db);
    await writeShowcaseHomeSettings(db, {
      mode: "product",
      productSlug: "pocket-reader",
      feedTitle: "OpenRin Apps",
      feedDescription: "Catalog of official apps",
    });

    await createShowcaseProduct(db, {
      slug: "pocket-reader",
      name: "Pocket Reader",
      tagline: "Calm reading experience",
      iconUrl: "/blob/icon.png",
      version: "v2.0.0",
      tags: ["iOS"],
      platforms: [{ os: "ios", label: "App Store", url: "https://apps.apple.com/app/id99" }],
      screenshots: ["/api/v1/media/5"],
      status: "published",
      includeInFeed: true,
    });
    await createShowcaseProduct(db, {
      slug: "hidden-from-feed",
      name: "Internal Tool",
      status: "published",
      includeInFeed: false,
    });
    await createShowcaseProduct(db, {
      slug: "draft-app",
      name: "Draft App",
      status: "draft",
      includeInFeed: true,
    });

    const feed = await buildShowcaseJsonFeed(db, "https://apps.example.com");
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.title).toBe("OpenRin Apps");
    expect(feed.description).toBe("Catalog of official apps");
    expect(feed.home_page_url).toBe("https://apps.example.com/apps");
    expect(feed.feed_url).toBe("https://apps.example.com/api/v1/showcase/feed.json");
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]).toMatchObject({
      id: "https://apps.example.com/apps/pocket-reader",
      url: "https://apps.example.com/apps/pocket-reader",
      title: "Pocket Reader",
      summary: "Calm reading experience",
      image: "https://apps.example.com/blob/icon.png",
      banner_image: "https://apps.example.com/api/v1/media/5",
      tags: ["iOS"],
      _openrin_product: {
        tagline: "Calm reading experience",
        version: "v2.0.0",
        icon: "https://apps.example.com/blob/icon.png",
        platforms: [{ os: "ios", label: "App Store", url: "https://apps.apple.com/app/id99" }],
      },
    });
  });

  test("settings gracefully default when site_settings table is absent", async () => {
    const { db } = createSqliteD1(false);
    const settings = await readShowcaseHomeSettings(db);
    expect(settings).toEqual({
      mode: "off",
      productSlug: "",
      feedTitle: "",
      feedDescription: "",
    });
  });
});

describe("public routes, SSR views, homepage takeover & MCP", () => {
  test("public HTTP routes serve JSON Feed 1.1 with CORS and block drafts", async () => {
    const { db } = createSqliteD1(true);
    await ensureShowcaseTables(db);
    await createShowcaseProduct(db, {
      slug: "public-app",
      name: "Public App",
      status: "published",
      includeInFeed: true,
    });
    await createShowcaseProduct(db, {
      slug: "secret-draft",
      name: "Secret Draft",
      status: "draft",
      includeInFeed: true,
    });

    const pub = createShowcasePublicRoutes(() => db);
    pub.onError((err, c) => {
      if (err instanceof AppError) {
        return c.json({ error: { code: err.code, message: err.messageKey } }, err.status as never);
      }
      return c.json({ error: { code: "INTERNAL", message: String(err) } }, 500);
    });
    const feedRes = await pub.fetch(new Request("https://example.com/feed.json"), {
      rawDb: db,
    } as never);
    expect(feedRes.status).toBe(200);
    expect(feedRes.headers.get("content-type")).toBe(JSON_FEED_CONTENT_TYPE);
    expect(feedRes.headers.get("access-control-allow-origin")).toBe("*");
    expect(feedRes.headers.get("cache-control")).toBe(JSON_FEED_CACHE_CONTROL);

    const listRes = await pub.fetch(new Request("https://example.com/products"), {
      rawDb: db,
    } as never);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { items: { slug: string }[] };
    expect(listBody.items.map((i) => i.slug)).toEqual(["public-app"]);

    const draftRes = await pub.fetch(new Request("https://example.com/products/secret-draft"), {
      rawDb: db,
    } as never);
    expect(draftRes.status).toBe(404);
  });

  test("SSR / returns null with 0 D1 queries when off, renders gallery or product when active", async () => {
    const { db, getPrepareCount, resetPrepareCount } = createSqliteD1(true);
    await ensureShowcaseTables(db);
    await createShowcaseProduct(db, {
      slug: "hero-app",
      name: "Hero App",
      tagline: "Built for speed",
      version: "v1.0.0",
      platforms: [{ os: "ios", label: "App Store", url: "https://apps.apple.com/app/hero" }],
      screenshots: ["/blob/shot1.png"],
      features: [{ title: "Instant Sync", description: "Edge cached everywhere." }],
      bodyMd: "**Release notes** ready.",
      status: "published",
      includeInFeed: true,
    });

    const pages = captureSsrPages();
    const homePage = pages.get("showcase-home")!;
    const feedPage = pages.get("showcase-feed")!;
    expect(homePage.priority).toBe(50);
    expect(feedPage.priority).toBe(30);

    // 1. mode = off -> 0 D1 queries!
    resetPrepareCount();
    const offResult = await homePage.load(
      {
        path: "/",
        url: new URL("https://example.com/"),
        db,
        site: {},
        preloadedSite: { publicSettings: { [SHOWCASE_HOME_SETTING_KEY]: { mode: "off" } } },
      },
      {},
    );
    expect(offResult).toBeNull();
    expect(getPrepareCount()).toBe(0);

    // 2. mode = gallery -> renders cards & slot
    const galleryLoaded = await homePage.load(
      {
        path: "/",
        url: new URL("https://example.com/"),
        db,
        site: {},
        preloadedSite: { publicSettings: { [SHOWCASE_HOME_SETTING_KEY]: { mode: "gallery" } } },
      },
      {},
    );
    expect(galleryLoaded).not.toBeNull();
    const galleryHtml = renderNode(
      homePage.render({
        data: galleryLoaded!.data,
        theme: {},
        site: { locale: "zh-CN", defaultLocale: "zh-CN" },
        render: {},
        slots: { "showcase:after-content": jsx("div", { class: "slot-probe", children: "EXT" }) },
        renderIsland: () => null,
        url: new URL("https://example.com/"),
      }) as never,
    );
    expect(galleryHtml).toContain("Hero App");
    expect(galleryHtml).toContain("slot-probe");
    expect(galleryHtml).toContain("<svg");

    // 3. mode = product -> renders landing page with lightbox attrs, features, bodyHtml, and slot
    const productLoaded = await homePage.load(
      {
        path: "/",
        url: new URL("https://example.com/"),
        db,
        site: {},
        preloadedSite: {
          publicSettings: {
            [SHOWCASE_HOME_SETTING_KEY]: { mode: "product", productSlug: "hero-app" },
          },
        },
      },
      {},
    );
    expect(productLoaded).not.toBeNull();
    expect(homePage.needsEnhancer?.(productLoaded!.data, {})).toBe(true);
    const productHtml = renderNode(
      homePage.render({
        data: productLoaded!.data,
        theme: {},
        site: { locale: "en", defaultLocale: "en" },
        render: {},
        slots: { "showcase:after-content": jsx("div", { class: "slot-probe", children: "AFTER" }) },
        renderIsland: () => null,
        url: new URL("https://example.com/"),
      }) as never,
    );
    expect(productHtml).toContain("data-rin-lightbox-group");
    expect(productHtml).toContain("data-rin-lightbox-target");
    expect(productHtml).toContain("data-rin-prose-enhance");
    expect(productHtml).toContain("data-has-images");
    expect(productHtml).toContain("Instant Sync");
    expect(productHtml).toContain("<strong>Release notes</strong>");
    expect(productHtml).toContain("AFTER");

    // 3b. plain product without screenshots/prose enhancements omits enhancer marker
    const plainProduct = await createShowcaseProduct(db, {
      slug: "plain-app",
      name: "Plain App",
      tagline: "No images here",
      status: "published",
      includeInFeed: false,
      bodyMd: "Just text.",
    });
    const productPage = pages.get("showcase-product")!;
    const plainHtml = renderNode(
      productPage.render({
        data: { kind: "product", product: plainProduct, isHome: false },
        theme: {},
        site: { locale: "en", defaultLocale: "en" },
        render: {},
        slots: {},
        renderIsland: () => null,
        url: new URL("https://example.com/apps/plain-app"),
      }) as never,
    );
    expect(plainHtml).not.toContain("data-rin-prose-enhance");

    // 4. /apps/feed.json rawResponse
    const feedLoaded = await feedPage.load(
      {
        path: "/apps/feed.json",
        url: new URL("https://example.com/apps/feed.json"),
        db,
        site: {},
        preloadedSite: {},
      },
      {},
    );
    expect(feedLoaded?.rawResponse?.contentType).toBe(JSON_FEED_CONTENT_TYPE);
    expect(feedLoaded?.rawResponse?.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    expect(feedLoaded?.rawResponse?.cacheControl).toBe(JSON_FEED_CACHE_CONTROL);
  });

  test("mirror paths include locales and conditionally include /", async () => {
    const { db } = createSqliteD1(true);
    await ensureShowcaseTables(db);
    await createShowcaseProduct(db, {
      slug: "alpha-app",
      name: "Alpha",
      status: "published",
    });

    const offPaths = await buildShowcaseMirrorPaths({
      db,
      locales: ["zh-CN", "en"],
      defaultLocale: "zh-CN",
    });
    expect(offPaths).toContain("/apps");
    expect(offPaths).toContain("/apps/alpha-app");
    expect(offPaths).toContain("/en/apps");
    expect(offPaths).toContain("/en/apps/alpha-app");
    expect(offPaths).not.toContain("/");

    await writeShowcaseHomeSettings(db, { mode: "gallery" });
    const onPaths = await buildShowcaseMirrorPaths({
      db,
      locales: ["zh-CN", "en"],
      defaultLocale: "zh-CN",
    });
    expect(onPaths).toContain("/");
    expect(onPaths).toContain("/en/");
  });

  test("MCP tools support list, upsert, and delete with accurate cache scope", async () => {
    const { db } = createSqliteD1(true);
    const listTool = SHOWCASE_MCP_TOOLS.find((t) => t.name === "list_showcase_products")!;
    const upsertTool = SHOWCASE_MCP_TOOLS.find((t) => t.name === "upsert_showcase_product")!;
    const deleteTool = SHOWCASE_MCP_TOOLS.find((t) => t.name === "delete_showcase_product")!;

    const created = await upsertTool.execute(
      { slug: "mcp-app", name: "MCP App", status: "published" },
      { rawDb: db } as never,
    );
    expect(created.isError).toBeUndefined();
    expect(created.cacheScope).toBe(SHOWCASE_CACHE_SCOPE);
    const createdId = (created.data as { item: { id: number } }).item.id;

    await writeShowcaseHomeSettings(db, { mode: "product", productSlug: "mcp-app" });
    const updated = await upsertTool.execute({ slug: "mcp-app", name: "MCP App v2" }, {
      rawDb: db,
    } as never);
    expect(updated.cacheScope).toBe("full");

    const listed = await listTool.execute({}, { rawDb: db } as never);
    expect((listed.data as { total: number }).total).toBe(1);

    const deleted = await deleteTool.execute({ id: createdId }, { rawDb: db } as never);
    expect(deleted.mutated).toBe(true);
    expect(deleted.cacheScope).toBe("full");
  });

  test("server plugin mounts routes + MCP tools and cache scope reacts to home takeover", async () => {
    const { db } = createSqliteD1(true);
    await ensureShowcaseTables(db);
    const mounted = new Map<string, unknown>();
    const tools: string[] = [];

    showcaseServerPlugin.apply(
      {
        require(name: string) {
          if (name === "db") return { raw: db };
          if (name === "router") {
            return {
              route(prefix: string, r: unknown) {
                mounted.set(prefix, r);
                return () => {};
              },
            };
          }
          throw new Error(`Unknown service: ${name}`);
        },
        service(name: string) {
          if (name === "mcp") {
            return {
              registerTool(tool: { name: string }) {
                tools.push(tool.name);
                return () => {};
              },
            };
          }
          return undefined;
        },
        inject: () => {},
        onDispose: () => {},
      } as never,
      {} as never,
    );

    expect([...mounted.keys()].sort()).toEqual(["/v1/admin/showcase", "/v1/showcase"]);
    expect(tools.sort()).toEqual([
      "delete_showcase_product",
      "list_showcase_products",
      "upsert_showcase_product",
    ]);

    expect(await resolveProductMutationCacheScope(db, ["foo"])).toBe(SHOWCASE_CACHE_SCOPE);
    const s1 = await writeShowcaseHomeSettings(db, { mode: "product", productSlug: "foo" });
    expect(s1.homeChanged).toBe(true);
    expect(await resolveProductMutationCacheScope(db, ["bar"])).toBe(SHOWCASE_CACHE_SCOPE);
    expect(await resolveProductMutationCacheScope(db, ["foo"])).toBe("full");

    const s2 = await writeShowcaseHomeSettings(db, { feedTitle: "New Title" });
    expect(s2.homeChanged).toBe(false);

    const s3 = await writeShowcaseHomeSettings(db, { mode: "gallery" });
    expect(s3.homeChanged).toBe(true);
    expect(await resolveProductMutationCacheScope(db, ["anything"])).toBe("full");

    // Verify unauthenticated admin route is guarded
    const adminRouter = createShowcaseAdminRoutes(() => db);
    adminRouter.onError((err, c) => {
      if (err instanceof AppError) {
        return c.json({ error: { code: err.code } }, err.status as never);
      }
      return c.json({ error: { code: "INTERNAL" } }, 500);
    });
    const unauth = await adminRouter.fetch(new Request("https://example.com/products"), {
      rawDb: db,
    } as never);
    expect([401, 403]).toContain(unauth.status);
  });
});

describe("lazy schema fallback on read paths", () => {
  function createAuthedAdminRouter(db: RinD1Database) {
    const wrapper = new Router<ServerEnv>();
    wrapper.use("*", async (c, next) => {
      c.set("user", { id: 1, role: "admin" } as never);
      c.set("rawDb", db as never);
      await next();
    });
    wrapper.route(
      "/",
      createShowcaseAdminRoutes(() => db),
    );
    wrapper.onError((err, c) => {
      if (err instanceof AppError) {
        return c.json({ error: { code: err.code, message: err.messageKey } }, err.status as never);
      }
      return c.json({ error: { code: "INTERNAL", message: String(err) } }, 500);
    });
    return wrapper;
  }

  function createPublicRouter(db: RinD1Database) {
    const pub = createShowcasePublicRoutes(() => db);
    pub.onError((err, c) => {
      if (err instanceof AppError) {
        return c.json({ error: { code: err.code, message: err.messageKey } }, err.status as never);
      }
      return c.json({ error: { code: "INTERNAL", message: String(err) } }, 500);
    });
    return pub;
  }

  test("withShowcaseSchema skips DDL when schema exists, initializes once on missing schema, and rethrows non-schema errors", async () => {
    const { db, raw, getDdlCount, resetDdlCount } = createSqliteD1(false);
    raw.exec(SHOWCASE_MIGRATIONS[0]!.sql);

    resetDdlCount();
    const ok = await withShowcaseSchema(db, () => listShowcaseProducts(db));
    expect(ok.total).toBe(0);
    expect(getDdlCount()).toBe(0);

    const fresh = createSqliteD1(false);
    const createdCount = await withShowcaseSchema(fresh.db, () => listShowcaseProducts(fresh.db));
    expect(createdCount.total).toBe(0);
    expect(fresh.getDdlCount()).toBe(2);

    fresh.resetDdlCount();
    await expect(
      withShowcaseSchema(fresh.db, async () => {
        throw new Error("D1 network timeout");
      }),
    ).rejects.toThrow("D1 network timeout");
    expect(fresh.getDdlCount()).toBe(0);
  });

  test("all read paths execute 0 DDL statements when tables already exist on a cold DB handle", async () => {
    const { db, raw, getDdlCount, resetDdlCount } = createSqliteD1(true);
    // Pre-create tables directly via raw SQLite so `db` is NOT in `ensuredDbs`
    raw.exec(SHOWCASE_MIGRATIONS[0]!.sql);
    await createShowcaseProduct(db, {
      slug: "cold-app",
      name: "Cold App",
      status: "published",
      includeInFeed: true,
    });
    resetDdlCount();

    const pub = createPublicRouter(db);
    const listRes = await pub.fetch(new Request("https://example.com/products"), {
      rawDb: db,
    } as never);
    expect(listRes.status).toBe(200);
    expect(((await listRes.json()) as { items: { slug: string }[] }).items[0]?.slug).toBe(
      "cold-app",
    );

    const slugRes = await pub.fetch(new Request("https://example.com/products/cold-app"), {
      rawDb: db,
    } as never);
    expect(slugRes.status).toBe(200);
    expect(((await slugRes.json()) as { item: { slug: string } }).item.slug).toBe("cold-app");

    const feed = await buildShowcaseJsonFeed(db, "https://apps.example.com");
    expect(feed.items).toHaveLength(1);

    const adminRouter = createAuthedAdminRouter(db);
    const adminListRes = await adminRouter.fetch(new Request("https://example.com/products"), {
      rawDb: db,
    } as never);
    expect(adminListRes.status).toBe(200);
    expect(((await adminListRes.json()) as { total: number }).total).toBe(1);

    const mirrorPaths = await buildShowcaseMirrorPaths({
      db,
      locales: ["zh-CN", "en"],
      defaultLocale: "zh-CN",
    });
    expect(mirrorPaths).toContain("/apps/cold-app");

    const pages = captureSsrPages();
    const homeGallery = await pages.get("showcase-home")!.load(
      {
        path: "/",
        url: new URL("https://example.com/"),
        db,
        site: {},
        preloadedSite: { publicSettings: { [SHOWCASE_HOME_SETTING_KEY]: { mode: "gallery" } } },
      },
      {},
    );
    expect(homeGallery?.data).toMatchObject({ kind: "gallery" });

    const homeProduct = await pages.get("showcase-home")!.load(
      {
        path: "/",
        url: new URL("https://example.com/"),
        db,
        site: {},
        preloadedSite: {
          publicSettings: {
            [SHOWCASE_HOME_SETTING_KEY]: { mode: "product", productSlug: "cold-app" },
          },
        },
      },
      {},
    );
    expect(homeProduct?.data).toMatchObject({ kind: "product" });

    const gallery = await pages.get("showcase-gallery")!.load(
      {
        path: "/apps",
        url: new URL("https://example.com/apps"),
        db,
        site: {},
        preloadedSite: {},
      },
      {},
    );
    expect(gallery?.data).toMatchObject({ kind: "gallery" });

    const product = await pages.get("showcase-product")!.load(
      {
        path: "/apps/cold-app",
        url: new URL("https://example.com/apps/cold-app"),
        db,
        site: {},
        preloadedSite: {},
      },
      { slug: "cold-app" },
    );
    expect(product?.data).toMatchObject({ kind: "product" });

    const listTool = SHOWCASE_MCP_TOOLS.find((t) => t.name === "list_showcase_products")!;
    const mcpResult = await listTool.execute({}, { rawDb: db } as never);
    expect((mcpResult.data as { total: number }).total).toBe(1);

    expect(getDdlCount()).toBe(0);
  });

  test("isMissingShowcaseSchemaError walks err.cause up to depth 5 safely", () => {
    expect(isMissingShowcaseSchemaError(new Error("no such table: showcase_products"))).toBe(true);
    expect(isMissingShowcaseSchemaError(new Error("SQLITE_ERROR: No such column: foo"))).toBe(true);
    expect(isMissingShowcaseSchemaError("no such table: showcase_products")).toBe(true);
    expect(isMissingShowcaseSchemaError(null)).toBe(false);
    expect(isMissingShowcaseSchemaError(undefined)).toBe(false);
    expect(isMissingShowcaseSchemaError(new Error("D1 timeout"))).toBe(false);

    const wrap = (inner: unknown, hops: number): Error => {
      let current: unknown = inner;
      for (let i = 0; i < hops; i += 1) {
        current = new Error(`layer ${i}`, { cause: current });
      }
      return current as Error;
    };

    const root = new Error("D1_ERROR: no such table: showcase_products");
    expect(isMissingShowcaseSchemaError(wrap(root, 1))).toBe(true);
    expect(isMissingShowcaseSchemaError(wrap(root, 5))).toBe(true);
    expect(isMissingShowcaseSchemaError(wrap(root, 6))).toBe(false);

    const a: { message: string; cause?: unknown } = { message: "cycle a" };
    const b: { message: string; cause?: unknown } = { message: "cycle b", cause: a };
    a.cause = b;
    expect(isMissingShowcaseSchemaError(a)).toBe(false);
  });

  test("withShowcaseReadFallback returns fallback on missing schema (including cause) and rethrows others", async () => {
    const wrapped = new Error("query failed", {
      cause: new Error("no such table: showcase_products"),
    });
    const fallback = await withShowcaseReadFallback(async () => {
      throw wrapped;
    }, []);
    expect(fallback).toEqual([]);

    await expect(
      withShowcaseReadFallback(async () => {
        throw new Error("D1 network timeout");
      }, []),
    ).rejects.toThrow("D1 network timeout");
  });

  test("styles.less defines focus-visible outlines and prefers-reduced-motion resets", () => {
    const styles = readFileSync(resolve(import.meta.dir, "../styles.less"), "utf8");
    expect(styles).toContain(".rin-showcase-back:focus-visible");
    expect(styles).toContain(".rin-showcase-cta:focus-visible");
    expect(styles).toContain(".rin-showcase-card:focus-visible");
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(styles).toContain("transition: none");
    expect(styles).toContain("transform: none");
  });

  test("all public routes, SSR loaders, and admin list return empty/404 with 0 DDL/PRAGMA on cold read-only D1", async () => {
    const cases: { name: string; run: (db: RinD1Database) => Promise<void> }[] = [
      {
        name: "GET /products",
        async run(db) {
          const res = await createPublicRouter(db).fetch(
            new Request("https://example.com/products"),
            { rawDb: db } as never,
          );
          expect(res.status).toBe(200);
          expect(await res.json()).toEqual({ items: [] });
        },
      },
      {
        name: "GET /products/:slug",
        async run(db) {
          const res = await createPublicRouter(db).fetch(
            new Request("https://example.com/products/missing-app"),
            { rawDb: db } as never,
          );
          expect(res.status).toBe(404);
        },
      },
      {
        name: "GET /feed.json",
        async run(db) {
          const res = await createPublicRouter(db).fetch(
            new Request("https://example.com/feed.json"),
            { rawDb: db } as never,
          );
          expect(res.status).toBe(200);
          const body = (await res.json()) as { items: unknown[] };
          expect(body.items).toEqual([]);
        },
      },
      {
        name: "buildShowcaseJsonFeed",
        async run(db) {
          const feed = await buildShowcaseJsonFeed(db, "https://apps.example.com");
          expect(feed.items).toEqual([]);
        },
      },
      {
        name: "admin GET /products",
        async run(db) {
          const res = await createAuthedAdminRouter(db).fetch(
            new Request("https://example.com/products?page=0&pageSize=999"),
            { rawDb: db } as never,
          );
          expect(res.status).toBe(200);
          expect(await res.json()).toEqual({ items: [], total: 0, page: 1, pageSize: 50 });
        },
      },
      {
        name: "buildShowcaseMirrorPaths",
        async run(db) {
          const paths = await buildShowcaseMirrorPaths({ db });
          expect(paths).toEqual(["/apps"]);
        },
      },
      {
        name: "SSR showcase-feed",
        async run(db) {
          const pages = captureSsrPages();
          const loaded = await pages.get("showcase-feed")!.load(
            {
              path: "/apps/feed.json",
              url: new URL("https://example.com/apps/feed.json"),
              db,
              site: {},
              preloadedSite: {},
            },
            {},
          );
          expect(loaded?.rawResponse?.status).toBe(200);
          const body = JSON.parse(loaded!.rawResponse!.body) as { items: unknown[] };
          expect(body.items).toEqual([]);
        },
      },
      {
        name: "SSR showcase-home (gallery)",
        async run(db) {
          const pages = captureSsrPages();
          const loaded = await pages.get("showcase-home")!.load(
            {
              path: "/",
              url: new URL("https://example.com/"),
              db,
              site: {},
              preloadedSite: {
                publicSettings: { [SHOWCASE_HOME_SETTING_KEY]: { mode: "gallery" } },
              },
            },
            {},
          );
          expect(loaded?.data).toEqual({ kind: "gallery", products: [] });
        },
      },
      {
        name: "SSR showcase-home (product)",
        async run(db) {
          const pages = captureSsrPages();
          const loaded = await pages.get("showcase-home")!.load(
            {
              path: "/",
              url: new URL("https://example.com/"),
              db,
              site: {},
              preloadedSite: {
                publicSettings: {
                  [SHOWCASE_HOME_SETTING_KEY]: { mode: "product", productSlug: "missing-app" },
                },
              },
            },
            {},
          );
          expect(loaded).toBeNull();
        },
      },
      {
        name: "SSR showcase-gallery",
        async run(db) {
          const pages = captureSsrPages();
          const loaded = await pages.get("showcase-gallery")!.load(
            {
              path: "/apps",
              url: new URL("https://example.com/apps"),
              db,
              site: {},
              preloadedSite: {},
            },
            {},
          );
          expect(loaded?.data).toEqual({ kind: "gallery", products: [] });
        },
      },
      {
        name: "SSR showcase-product",
        async run(db) {
          const pages = captureSsrPages();
          const loaded = await pages.get("showcase-product")!.load(
            {
              path: "/apps/missing-app",
              url: new URL("https://example.com/apps/missing-app"),
              db,
              site: {},
              preloadedSite: {},
            },
            { slug: "missing-app" },
          );
          expect(loaded).toBeNull();
        },
      },
    ];

    for (const entry of cases) {
      const { db, getDdlCount } = createSqliteD1(true, true);
      await entry.run(db);
      expect({ case: entry.name, ddlOrPragma: getDdlCount() }).toEqual({
        case: entry.name,
        ddlOrPragma: 0,
      });
    }
  });

  test("MCP list_showcase_products executes 0 DDL on cold read-only D1", async () => {
    const { db, getDdlCount } = createSqliteD1(true, true);
    const listTool = SHOWCASE_MCP_TOOLS.find((t) => t.name === "list_showcase_products")!;
    const result = await listTool.execute({ page: 0, pageSize: 999 }, { rawDb: db } as never);
    expect(result.isError).toBeUndefined();
    expect(result.data).toEqual({ items: [], total: 0, page: 1, pageSize: 50 });
    expect(getDdlCount()).toBe(0);
  });

  test("writeShowcaseHomeSettings skips unchanged writes and bumps cache_epoch on changes", async () => {
    const { db, raw } = createSqliteD1(true);
    const readEpoch = () => {
      const row = raw
        .query("SELECT value_json FROM site_settings WHERE key = ? LIMIT 1")
        .get(SETTING_KEYS.CACHE_EPOCH) as { value_json?: string } | null;
      return row?.value_json ?? null;
    };
    expect(readEpoch()).toBeNull();

    const first = await writeShowcaseHomeSettings(db, {
      mode: "product",
      productSlug: "alpha",
      feedTitle: "Alpha Feed",
      feedDescription: "Alpha desc",
    });
    expect(first.homeChanged).toBe(true);
    expect(readEpoch()).toBe("2");

    // Re-writing identical normalized values must skip write and NOT bump cache_epoch
    const unchanged = await writeShowcaseHomeSettings(db, {
      mode: "product",
      productSlug: "alpha",
    });
    expect(unchanged.homeChanged).toBe(false);
    expect(readEpoch()).toBe("2");

    // Changing a field writes and bumps cache_epoch again
    const changed = await writeShowcaseHomeSettings(db, { feedTitle: "Beta Feed" });
    expect(changed.homeChanged).toBe(false);
    expect(readEpoch()).toBe("3");
  });

  test("admin write routes return 503 with X-Rin-Degraded and skipD1Bookmark on D1 quota errors", async () => {
    const quotaError = new Error("D1_ERROR: daily row write limit exceeded");
    const makeQuotaDb = (): RinD1Database => {
      const makeStmt = (): RinD1PreparedStatement =>
        ({
          bind: () => makeStmt(),
          first: async () => null,
          all: async () => {
            throw quotaError;
          },
          run: async () => {
            throw quotaError;
          },
        }) as unknown as RinD1PreparedStatement;
      return {
        prepare: () => makeStmt(),
        batch: async () => {
          throw quotaError;
        },
        exec: async () => {
          throw quotaError;
        },
      } as unknown as RinD1Database;
    };

    const quotaDb = makeQuotaDb();
    const adminRouter = createAuthedAdminRouter(quotaDb);
    const cases: Array<{ name: string; req: Request }> = [
      {
        name: "POST /products",
        req: new Request("https://example.com/products", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ slug: "quota-app", name: "Quota App" }),
        }),
      },
      {
        name: "PATCH /products/:id",
        req: new Request("https://example.com/products/1", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: "Updated" }),
        }),
      },
      {
        name: "PATCH /products/:id/status",
        req: new Request("https://example.com/products/1/status", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "published" }),
        }),
      },
      {
        name: "DELETE /products/:id",
        req: new Request("https://example.com/products/1", { method: "DELETE" }),
      },
      {
        name: "PATCH /settings",
        req: new Request("https://example.com/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "gallery" }),
        }),
      },
    ];

    for (const entry of cases) {
      const res = await adminRouter.fetch(entry.req, { rawDb: quotaDb } as never);
      expect({ case: entry.name, status: res.status }).toEqual({ case: entry.name, status: 503 });
      expect(res.headers.get("X-Rin-Degraded")).toBe("d1-write-quota");
      expect(res.headers.get("X-Rin-Skip-D1-Bookmark")).toBe("1");
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }

    // Non-quota unexpected error must not be masked as d1-write-quota
    const unexpectedErr = new Error("D1 network timeout");
    const errDb = {
      prepare: () => ({
        bind: () => ({
          first: async () => null,
          all: async () => {
            throw unexpectedErr;
          },
          run: async () => {
            throw unexpectedErr;
          },
        }),
      }),
      batch: async () => {
        throw unexpectedErr;
      },
    } as unknown as RinD1Database;
    const errRes = await createAuthedAdminRouter(errDb).fetch(
      new Request("https://example.com/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "gallery" }),
      }),
      { rawDb: errDb } as never,
    );
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get("X-Rin-Degraded")).toBeNull();
  });

  test("ShowcaseRow.vue defines focus-visible outline on .sc-icon-link", () => {
    const vue = readFileSync(resolve(import.meta.dir, "../admin/ShowcaseRow.vue"), "utf8");
    expect(vue).toMatch(/\.sc-icon-link\s*\{[\s\S]*&:focus-visible\s*\{[\s\S]*outline:/);
  });
});
