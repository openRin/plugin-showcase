/** @jsxImportSource @openrin/jsx */
import type { RinD1Database } from "@openrin/contracts";
import type { SsrNode } from "@openrin/jsx";
import { defineSsrPlugin, type SsrPageDefinition } from "@openrin/plugin-kernel/ssr";
import type { RinTheme, ThemeSiteViewModel } from "@openrin/theme-sdk";
import {
  getShowcaseNavLabel,
  getShowcasePublicCopy,
  registerShowcasePublicI18n,
} from "./i18n/public.ts";
import {
  buildShowcaseMirrorPathsForLocales,
  matchShowcaseFeedPath,
  matchShowcaseGalleryPath,
  matchShowcaseHomePath,
  matchShowcaseProductPath,
} from "./lib/paths.ts";
import {
  parseShowcaseHomeSettings,
  SHOWCASE_HOME_SETTING_KEY,
  SHOWCASE_PLUGIN_ID,
  type ShowcaseProductDTO,
} from "./lib/types.ts";
import { withShowcaseReadFallback } from "./migrations.ts";
import {
  buildShowcaseJsonFeed,
  JSON_FEED_CACHE_CONTROL,
  JSON_FEED_CONTENT_TYPE,
  JSON_FEED_CORS_HEADERS,
} from "./server/feed.ts";
import {
  getShowcaseProductBySlug,
  listPublishedShowcaseProducts,
  listPublishedShowcaseSlugs,
} from "./server/repository.ts";
import { readShowcaseHomeSettings } from "./server/settings.ts";
import { renderShowcaseGalleryView } from "./ssr/gallery-view.tsx";
import { renderShowcaseLandingView } from "./ssr/landing-view.tsx";

registerShowcasePublicI18n();

export type ShowcasePageData =
  | { readonly kind: "gallery"; readonly products: ShowcaseProductDTO[] }
  | { readonly kind: "product"; readonly product: ShowcaseProductDTO; readonly isHome: boolean };

export type ExtendedSsrPageDefinition<TData> = SsrPageDefinition<TData> & {
  readonly pluginId?: string;
  readonly mirrorPaths?: (ctx: ShowcaseMirrorPathsContext) => Promise<string[]>;
};

export interface ShowcaseMirrorPathsContext {
  readonly db: RinD1Database;
  readonly locales?: readonly string[];
  readonly defaultLocale?: string;
}

function readHomeSettingsFromSiteHint(
  siteLike: Record<string, unknown> | undefined,
): ReturnType<typeof parseShowcaseHomeSettings> | null {
  if (!siteLike) return null;
  const pub = siteLike.publicSettings;
  if (!pub || typeof pub !== "object") return null;
  const raw = (pub as Record<string, unknown>)[SHOWCASE_HOME_SETTING_KEY];
  if (raw === undefined) return null;
  return parseShowcaseHomeSettings(raw);
}

export async function buildShowcaseMirrorPaths(ctx: ShowcaseMirrorPathsContext): Promise<string[]> {
  const [slugs, home] = await Promise.all([
    withShowcaseReadFallback(() => listPublishedShowcaseSlugs(ctx.db), []),
    readShowcaseHomeSettings(ctx.db),
  ]);
  return buildShowcaseMirrorPathsForLocales(
    slugs,
    home.mode !== "off",
    ctx.locales,
    ctx.defaultLocale ?? "zh-CN",
  );
}

function wrapInThemeLayout(
  theme: Record<string, unknown>,
  site: Record<string, unknown>,
  render: Record<string, unknown>,
  slots: Record<string, unknown>,
  title: string,
  content: SsrNode,
): unknown {
  const t = theme as unknown as RinTheme;
  const s = site as unknown as ThemeSiteViewModel;
  if (t.Layout) {
    const Layout = t.Layout;
    return (
      <Layout
        site={s}
        render={render as never}
        headerActions={slots.headerActions as never}
        title={title}
      >
        {content}
      </Layout>
    );
  }
  return content;
}

function renderShowcasePage(
  data: ShowcasePageData,
  theme: Record<string, unknown>,
  site: Record<string, unknown>,
  render: Record<string, unknown>,
  slots: Record<string, unknown>,
): unknown {
  const s = site as unknown as ThemeSiteViewModel & { defaultLocale?: string };
  const locale = typeof s.locale === "string" ? s.locale : "zh-CN";
  const defaultLocale = typeof s.defaultLocale === "string" ? s.defaultLocale : locale;
  const afterContentSlot = (slots["showcase:after-content"] as SsrNode | null | undefined) ?? null;

  if (data.kind === "gallery") {
    const copy = getShowcasePublicCopy(locale);
    const content = renderShowcaseGalleryView({
      products: data.products,
      locale,
      defaultLocale,
      afterContentSlot,
    });
    return wrapInThemeLayout(theme, site, render, slots, copy.galleryTitle, content);
  }

  const content = renderShowcaseLandingView({
    product: data.product,
    locale,
    defaultLocale,
    isHome: data.isHome,
    afterContentSlot,
  });
  return wrapInThemeLayout(theme, site, render, slots, data.product.name, content);
}

export const showcaseSsrPlugin = defineSsrPlugin({
  id: SHOWCASE_PLUGIN_ID,
  inject: { required: ["ssr"] },
  apply(ctx) {
    const ssr = ctx.require("ssr");

    ctx.onDispose(
      ssr.addNavItem(
        (site) => {
          const s = site as unknown as ThemeSiteViewModel;
          const locale = typeof s.locale === "string" ? s.locale : "zh-CN";
          return {
            id: "showcase",
            label: getShowcaseNavLabel(locale),
            labelKey: "nav.apps",
            path: "/apps",
            activePatterns: [/^\/apps(?:\/.*)?$/],
          };
        },
        { order: 35 },
      ),
    );

    // JSON Feed 1.1 endpoint at /apps/feed.json
    const feedPageDef: ExtendedSsrPageDefinition<{ kind: "feed" }> = {
      id: "showcase-feed",
      pluginId: SHOWCASE_PLUGIN_ID,
      priority: 30,
      match: matchShowcaseFeedPath,
      async load({ db, url }) {
        const feed = await buildShowcaseJsonFeed(db, url.origin);
        return {
          data: { kind: "feed" },
          rawResponse: {
            body: JSON.stringify(feed, null, 2),
            contentType: JSON_FEED_CONTENT_TYPE,
            status: 200,
            cacheControl: JSON_FEED_CACHE_CONTROL,
            headers: { ...JSON_FEED_CORS_HEADERS },
          },
        };
      },
      render() {
        return null;
      },
    };
    ctx.onDispose(ssr.addPage(feedPageDef));

    // Optional homepage takeover at / (0 D1 queries when off/missing)
    const homePageDef: ExtendedSsrPageDefinition<ShowcasePageData> = {
      id: "showcase-home",
      pluginId: SHOWCASE_PLUGIN_ID,
      priority: 50,
      slots: ["showcase:after-content"],
      match: matchShowcaseHomePath,
      async load(loadCtx) {
        const { db, preloadedSite } = loadCtx;
        const siteHint = (loadCtx as { siteHint?: Record<string, unknown> }).siteHint;
        const settings = readHomeSettingsFromSiteHint(preloadedSite ?? siteHint);
        if (!settings || settings.mode === "off") return null;

        if (settings.mode === "gallery") {
          const products = await withShowcaseReadFallback(
            () => listPublishedShowcaseProducts(db),
            [],
          );
          return {
            data: { kind: "gallery", products },
            site: preloadedSite,
            slotModel: { mode: "gallery", count: products.length },
          };
        }
        if (!settings.productSlug) return null;
        const product = await withShowcaseReadFallback(
          () => getShowcaseProductBySlug(db, settings.productSlug, true),
          null,
        );
        if (!product) return null;
        return {
          data: { kind: "product", product, isHome: true },
          site: preloadedSite,
          slotModel: { mode: "product", slug: product.slug, product },
        };
      },
      needsEnhancer(data) {
        return (
          data.kind === "product" &&
          (data.product.screenshots.length > 0 || data.product.bodyHtml.length > 0)
        );
      },
      render({ data, theme, site, render, slots }) {
        return renderShowcasePage(data, theme, site, render, slots);
      },
    };
    ctx.onDispose(ssr.addPage(homePageDef));

    // /apps gallery page
    const galleryPageDef: ExtendedSsrPageDefinition<ShowcasePageData> = {
      id: "showcase-gallery",
      pluginId: SHOWCASE_PLUGIN_ID,
      priority: 20,
      slots: ["showcase:after-content"],
      mirrorPaths: buildShowcaseMirrorPaths,
      match: matchShowcaseGalleryPath,
      async load({ db, preloadedSite }) {
        const products = await withShowcaseReadFallback(
          () => listPublishedShowcaseProducts(db),
          [],
        );
        return {
          data: { kind: "gallery", products },
          site: preloadedSite,
          slotModel: { mode: "gallery", count: products.length },
        };
      },
      render({ data, theme, site, render, slots }) {
        return renderShowcasePage(data, theme, site, render, slots);
      },
    };
    ctx.onDispose(ssr.addPage(galleryPageDef));

    // /apps/:slug landing page
    const productPageDef: ExtendedSsrPageDefinition<ShowcasePageData> = {
      id: "showcase-product",
      pluginId: SHOWCASE_PLUGIN_ID,
      priority: 20,
      slots: ["showcase:after-content"],
      match: matchShowcaseProductPath,
      async load({ db, preloadedSite }, params) {
        const slug = params.slug ?? "";
        if (!slug) return null;
        const product = await withShowcaseReadFallback(
          () => getShowcaseProductBySlug(db, slug, true),
          null,
        );
        if (!product) return null;
        return {
          data: { kind: "product", product, isHome: false },
          site: preloadedSite,
          slotModel: { mode: "product", slug: product.slug, product },
        };
      },
      needsEnhancer(data) {
        return (
          data.kind === "product" &&
          (data.product.screenshots.length > 0 || data.product.bodyHtml.length > 0)
        );
      },
      render({ data, theme, site, render, slots }) {
        return renderShowcasePage(data, theme, site, render, slots);
      },
    };
    ctx.onDispose(ssr.addPage(productPageDef));
  },
});

export default showcaseSsrPlugin;
