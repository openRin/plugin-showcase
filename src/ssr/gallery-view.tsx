/** @jsxImportSource @openrin/jsx */
import type { SsrNode } from "@openrin/jsx";
import { Icon } from "@openrin/ui/ssr";
import { AppWindow, ArrowUpRight } from "lucide";
import { getShowcasePublicCopy } from "../i18n/public.ts";
import { localizeShowcasePath } from "../lib/paths.ts";
import { isValidImageUrl, type ShowcaseProductDTO } from "../lib/types.ts";
import { PlatformIcon } from "./platform-icon.tsx";

export interface GalleryViewOptions {
  products: readonly ShowcaseProductDTO[];
  locale: string;
  defaultLocale: string;
  afterContentSlot?: SsrNode | null;
}

export function renderShowcaseGalleryView({
  products,
  locale,
  defaultLocale,
  afterContentSlot,
}: GalleryViewOptions): SsrNode {
  const copy = getShowcasePublicCopy(locale);

  return (
    <section class="rin-showcase-gallery-page">
      <header class="rin-showcase-gallery-header">
        <h1 class="rin-showcase-gallery-title">{copy.galleryTitle}</h1>
      </header>

      {products.length === 0 ? (
        <div class="rin-showcase-empty">
          <p class="rin-showcase-empty-title">{copy.emptyTitle}</p>
          <p class="rin-showcase-empty-desc">{copy.emptyDesc}</p>
        </div>
      ) : (
        <div class="rin-showcase-grid">
          {products.map((product) => {
            const href = localizeShowcasePath(
              `/apps/${encodeURIComponent(product.slug)}`,
              locale,
              defaultLocale,
            );
            const safeIcon =
              product.iconUrl && isValidImageUrl(product.iconUrl) ? product.iconUrl : "";
            const uniqueOs = [...new Set(product.platforms.map((p) => p.os))].slice(0, 6);

            return (
              <a href={href} class="rin-showcase-card">
                <div class="rin-showcase-card-head">
                  <div class="rin-showcase-icon-frame rin-showcase-icon-frame--sm">
                    {safeIcon ? (
                      <img
                        src={safeIcon}
                        alt={product.name}
                        class="rin-showcase-icon-img"
                        loading="lazy"
                      />
                    ) : (
                      <Icon icon={AppWindow} size={24} class="rin-showcase-icon-fallback" />
                    )}
                  </div>
                  <div class="rin-showcase-card-heading">
                    <div class="rin-showcase-card-title-row">
                      <span class="rin-showcase-card-name">{product.name}</span>
                      {product.version ? (
                        <span class="rin-showcase-version">{product.version}</span>
                      ) : null}
                    </div>
                    {product.tagline ? (
                      <p class="rin-showcase-card-tagline">{product.tagline}</p>
                    ) : null}
                  </div>
                </div>

                <div class="rin-showcase-card-foot">
                  <div class="rin-showcase-os-chips">
                    {uniqueOs.map((os) => (
                      <span class="rin-showcase-os-chip" title={os}>
                        <PlatformIcon os={os} size={13} />
                      </span>
                    ))}
                  </div>
                  <span class="rin-showcase-card-link">
                    <span>{copy.viewProduct}</span>
                    <Icon icon={ArrowUpRight} size={14} />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      )}

      {afterContentSlot ? (
        <div class="rin-showcase-slot">{afterContentSlot}</div>
      ) : null}
    </section>
  );
}
