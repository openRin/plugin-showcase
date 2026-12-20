# `@openrin/plugin-showcase`

Official standalone product showcase & landing page plugin (`manifestVersion: 2`, id `showcase`) for OpenRin apps.

## Features

- **Product Gallery (`/apps`) & Landing Pages (`/apps/:slug`)**: Clean, Apple/Coolapk-inspired product hero with rounded app icon, version pill, tagline, multi-platform download buttons with crisp OS vector icons, horizontal screenshot strip with native lightbox zoom, feature highlights grid, and pre-sanitized Markdown details/changelog.
- **Optional Homepage Takeover (`/`)**: Configure `showcase.home` (`off` / `product` / `gallery`) from Admin. When `off`, the `/` route exits immediately with **0 D1 queries** and falls back seamlessly to the default blog home.
- **JSON Feed 1.1 Product Catalog**: Canonical feed published at `GET /api/v1/showcase/feed.json` (`Content-Type: application/feed+json; charset=utf-8`, CORS `*`, `max-age=300`) with the `_openrin_product` extension (`GET /apps/feed.json` available as an SSR alias on non-mirror deployments).
- **Decoupled Extension Slot**: Renders `slots["showcase:after-content"]` at the bottom of both gallery and product landing pages.
- **Admin Console & MCP**: Paginated management table, image uploader (`RinImageUpload`), dynamic platform & feature editors, homepage/feed settings dialog, 4-locale i18n (`en`, `zh-CN`, `zh-TW`, `ja`), and 3 MCP tools (`list_showcase_products`, `upsert_showcase_product`, `delete_showcase_product`).

## Documentation

- [中文文档](./docs/zh_CN/index.md)
- [English Documentation](./docs/en_US/index.md)

## Checks

```bash
bun install
bun run check
bun test
```
