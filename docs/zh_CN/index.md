# 产品展示与落地页

`@openrin/plugin-showcase` 是 OpenRin 官方独立的产品展示与落地页插件，适合独立开发者、应用作者和工作室展示应用作品、多平台下载入口与更新日志。

## 核心能力

- **产品目录页与落地页**：提供 `/apps` 产品画廊与 `/apps/:slug` 独立落地页，包含应用图标、版本号、一句话简介、多平台下载按钮、横向截图画廊（接入原生灯箱放大）、特性亮点卡片与安全消毒的 Markdown 详情/更新日志。
- **可选首页接管**：在后台“首页与订阅设置”中可将首页 `/` 切换为“关闭（默认博客首页）”“单个主打产品落地页”或“全部产品画廊”。关闭模式下首页零额外数据库查询，直接回退到默认首页。
- **JSON Feed 1.1 订阅源**：默认规范订阅源地址为 `GET /api/v1/showcase/feed.json`（允许跨域读取，附带 `_openrin_product` 扩展字段；非镜像部署下同时提供 `GET /apps/feed.json` 别名），方便外部聚合或客户端发现。
- **扩展插槽**：在画廊页与落地页底部预留 `showcase:after-content` 插槽，便于其他插件无耦合接入。
- **后台管理与 MCP**：支持分页列表、图片上传、多平台链接与亮点编辑、首页接管配置、四语界面，并提供 `list_showcase_products`、`upsert_showcase_product`、`delete_showcase_product` 三个 MCP 工具。

## 界面预览

![产品展示 /apps 画廊页面，展示应用图标、版本徽章与多平台图标](/screenshots/plugin-showcase-gallery.webp)

![产品独立落地页 /apps/rin-reader，含多平台下载按钮、截图画廊与核心亮点](/screenshots/plugin-showcase-landing.webp)

![产品展示管理后台列表与首页接管、JSON Feed 设置入口](/screenshots/plugin-showcase-admin.webp)

## 页面与接口

| 路径 | 说明 |
| --- | --- |
| `/` | 当 `showcase.home.mode` 为 `product` 或 `gallery` 时接管首页 |
| `/apps` | 已发布产品画廊 |
| `/apps/:slug` | 指定产品落地页 |
| `/apps/feed.json` | JSON Feed 1.1 产品目录别名（非镜像部署） |
| `GET /api/v1/showcase/feed.json` | 规范 JSON Feed 1.1 订阅接口（兼容 R2 镜像） |
| `GET /v1/showcase/products` | 公开已发布产品列表 |
| `GET /v1/showcase/products/:slug` | 公开已发布产品详情 |
| `/v1/admin/showcase/*` | 管理员产品与设置接口（需 `site:manage` 权限） |
