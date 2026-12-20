# AGENTS.md — `@openrin/plugin-showcase`

Official standalone product showcase & landing page plugin (`rin.plugin.json`, `manifestVersion: 2`, id `showcase`) for OpenRin apps: `/apps` gallery, `/apps/:slug` landing pages, optional `/` homepage takeover (`showcase.home` in `site_settings`, 0 D1 queries when `off`), JSON Feed 1.1 catalog at `/apps/feed.json` and `/v1/showcase/feed.json`, `showcase:after-content` slot, Admin management UI, 3 MCP tools, and 4-locale i18n.

## Commands

- `bun run check` (`tsc --noEmit`)
- `bun test`

## Boundaries

- Keep non-test source files `<= 300` lines; strict TypeScript, zero `any`, no `.mjs`, no Node-only imports in `src/`.
- Vue 3 (`<script setup lang="ts">`) + `@openrin/ui` `Rin*` primitives + `@openrin/admin-ui` (`AdminListState`, `AdminPagination`) + `lucide-vue-next` (`:size="N"`). Zero `innerHTML` / `outerHTML` / `insertAdjacentHTML`.
- Pure `.less` consuming `var(--rin-*)` directly — never `@import "@openrin/ui/styles/*.less"`, never Tailwind, never decorative left borders, never `tone="info"`.
- Strictly validate image URLs (`http(s)://` or safe `/blob/...` / `/api/v1/media/...`) and platform URLs (`http(s)://` only).
- Pre-render & sanitize `body_md` into `body_html` on save via `@openrin/markdown/edge` + `sanitizeRenderedHtml`.
- Emit `setCacheScope(c, "full")` when homepage takeover is active or changed; otherwise `setCacheScope(c, "plugin:showcase")`.
- Keep `docs/zh_CN/index.md` (`# 产品展示与落地页`) and `docs/en_US/index.md` (`# Product Showcase & Landing Pages`) synced whenever features, routes, or MCP tools change.
