# Product Showcase & Landing Pages

`@openrin/plugin-showcase` is the official standalone product showcase and landing page plugin for OpenRin, built for indie developers, app authors, and studios publishing apps, multi-platform download links, and changelogs.

## Features

- **Gallery & Landing Pages**: Provides a `/apps` product gallery and `/apps/:slug` landing pages with rounded app icons, version pills, taglines, multi-platform download buttons with OS vector icons, horizontal screenshot strips with native lightbox zoom, feature highlight cards, and sanitized Markdown details/changelogs.
- **Optional Homepage Takeover**: Switch `/` between `off` (default blog home), `product` (flagship product landing page), or `gallery` (all published products) in Admin settings. When `off`, the `/` route exits immediately with zero extra D1 queries.
- **JSON Feed 1.1 Catalog**: Canonical feed served at `GET /api/v1/showcase/feed.json` with CORS enabled (`Access-Control-Allow-Origin: *`) and the `_openrin_product` extension object (with `GET /apps/feed.json` kept as an SSR alias on non-mirror deployments).
- **Extension Slot**: Exposes `showcase:after-content` at the bottom of both gallery and landing pages for decoupled cross-plugin extensions.
- **Admin Console & MCP**: Includes a paginated product list, image uploader, platform and feature editors, homepage/feed settings dialog, 4-locale i18n (`en`, `zh-CN`, `zh-TW`, `ja`), and 3 MCP tools (`list_showcase_products`, `upsert_showcase_product`, `delete_showcase_product`).

## Screenshots

![Product Showcase /apps gallery page with app icons, version badges, and platform icons](/screenshots/plugin-showcase-gallery.webp)

![Product landing page /apps/rin-reader with multi-platform download buttons, screenshot strip, and feature highlights](/screenshots/plugin-showcase-landing.webp)

![Product Showcase admin console list with homepage takeover and JSON Feed settings](/screenshots/plugin-showcase-admin.webp)

## Routes & APIs

| Path | Description |
| --- | --- |
| `/` | Optional homepage takeover when `showcase.home.mode` is `product` or `gallery` |
| `/apps` | Published product gallery |
| `/apps/:slug` | Product landing page |
| `/apps/feed.json` | JSON Feed 1.1 alias (non-mirror deployments) |
| `GET /api/v1/showcase/feed.json` | Canonical JSON Feed 1.1 endpoint (R2-mirror safe) |
| `GET /v1/showcase/products` | Public published product list |
| `GET /v1/showcase/products/:slug` | Public published product detail |
| `/v1/admin/showcase/*` | Admin product & settings API (requires `site:manage`) |
