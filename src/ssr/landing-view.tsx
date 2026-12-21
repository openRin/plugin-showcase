/** @jsxImportSource @openrin/jsx */
import { raw, type SsrNode } from "@openrin/jsx";
import { Icon } from "@openrin/ui/ssr";
import { AppWindow, ArrowLeft, ExternalLink } from "lucide";
import { getShowcasePublicCopy } from "../i18n/public.ts";
import { localizeShowcasePath } from "../lib/paths.ts";
import { isValidHttpUrl, isValidImageUrl, type ShowcaseProductDTO } from "../lib/types.ts";
import { PlatformIcon } from "./platform-icon.tsx";

export interface LandingViewOptions {
  product: ShowcaseProductDTO;
  locale: string;
  defaultLocale: string;
  isHome: boolean;
  afterContentSlot?: SsrNode | null;
}

export function renderShowcaseLandingView({
  product,
  locale,
  defaultLocale,
  isHome,
  afterContentSlot,
}: LandingViewOptions): SsrNode {
  const copy = getShowcasePublicCopy(locale);
  const appsHref = localizeShowcasePath("/apps", locale, defaultLocale);
  const safeIcon = product.iconUrl && isValidImageUrl(product.iconUrl) ? product.iconUrl : "";
  const safePlatforms = product.platforms.filter((p) => isValidHttpUrl(p.url));
  const safeScreenshots = product.screenshots.filter((src) => src && isValidImageUrl(src));

  const hasImages = safeScreenshots.length > 0 || product.bodyHtml.includes("<img");
  const hasCode = product.bodyHtml.includes("<pre");
  const hasMath =
    product.bodyHtml.includes("data-rin-math=") || product.bodyHtml.includes('class="katex');
  const hasMermaid = product.bodyHtml.includes('data-language="mermaid"');
  const hasTables = product.bodyHtml.includes("<table");
  const needsProseEnhance = hasImages || hasCode || hasMath || hasMermaid || hasTables;

  return (
    <article class="rin-showcase-landing">
      {!isHome ? (
        <a href={appsHref} class="rin-showcase-back">
          <Icon icon={ArrowLeft} size={15} />
          <span>{copy.backToApps}</span>
        </a>
      ) : null}

      <header class="rin-showcase-hero">
        <div class="rin-showcase-hero-top">
          <div class="rin-showcase-icon-frame rin-showcase-icon-frame--lg">
            {safeIcon ? (
              <img
                src={safeIcon}
                alt={product.name}
                class="rin-showcase-icon-img"
                loading="eager"
              />
            ) : (
              <Icon icon={AppWindow} size={36} class="rin-showcase-icon-fallback" />
            )}
          </div>

          <div class="rin-showcase-hero-body">
            <div class="rin-showcase-title-row">
              <h1 class="rin-showcase-title">{product.name}</h1>
              {product.version ? <span class="rin-showcase-version">{product.version}</span> : null}
              {product.category ? (
                <span class="rin-showcase-category">{product.category}</span>
              ) : null}
            </div>
            {product.tagline ? <p class="rin-showcase-tagline">{product.tagline}</p> : null}
          </div>
        </div>

        {safePlatforms.length > 0 ? (
          <div class="rin-showcase-actions">
            {safePlatforms.map((platform, idx) => (
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                class={
                  idx === 0
                    ? "rin-showcase-cta rin-showcase-cta--primary"
                    : "rin-showcase-cta rin-showcase-cta--secondary"
                }
              >
                <PlatformIcon os={platform.os} size={17} />
                <span>{platform.label}</span>
                <Icon icon={ExternalLink} size={13} class="rin-showcase-cta-ext" />
              </a>
            ))}
          </div>
        ) : null}
      </header>

      {safeScreenshots.length > 0 ? (
        <section class="rin-showcase-section" aria-label={copy.screenshotsTitle}>
          <div class="rin-showcase-screenshots" data-rin-lightbox-group="">
            {safeScreenshots.map((src, idx) => (
              <div class="rin-showcase-shot-frame">
                <img
                  src={src}
                  alt={`${product.name} screenshot ${idx + 1}`}
                  class="rin-showcase-shot-img"
                  loading="lazy"
                  data-rin-lightbox-target=""
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {product.features.length > 0 ? (
        <section class="rin-showcase-section">
          <h2 class="rin-showcase-section-title">{copy.featuresTitle}</h2>
          <div class="rin-showcase-features">
            {product.features.map((feat) => (
              <div class="rin-showcase-feature-card">
                <h3 class="rin-showcase-feature-title">{feat.title}</h3>
                {feat.description ? (
                  <p class="rin-showcase-feature-desc">{feat.description}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {product.bodyHtml ? (
        <section class="rin-showcase-section rin-showcase-details">
          <h2 class="rin-showcase-section-title">{copy.detailsTitle}</h2>
          <div class="rin-prose rin-showcase-prose">{raw(product.bodyHtml)}</div>
        </section>
      ) : null}

      {afterContentSlot ? <div class="rin-showcase-slot">{afterContentSlot}</div> : null}

      {needsProseEnhance ? (
        <div
          hidden
          data-rin-prose-enhance=""
          data-has-code={hasCode ? "true" : undefined}
          data-has-math={hasMath ? "true" : undefined}
          data-has-mermaid={hasMermaid ? "true" : undefined}
          data-has-images={hasImages ? "true" : undefined}
          data-has-tables={hasTables ? "true" : undefined}
        />
      ) : null}
    </article>
  );
}
