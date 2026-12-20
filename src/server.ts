import { defineServerPlugin } from "@openrin/plugin-kernel/server";
import { registerShowcaseServerErrors } from "./i18n/errors.ts";
import { SHOWCASE_PLUGIN_ID } from "./lib/types.ts";
import { SHOWCASE_MIGRATIONS, SHOWCASE_OWNED_TABLES } from "./migrations.ts";
import { SHOWCASE_MCP_TOOLS } from "./server/mcp-tools.ts";
import { createShowcaseAdminRoutes } from "./server/routes-admin.ts";
import { createShowcasePublicRoutes } from "./server/routes-public.ts";

registerShowcaseServerErrors();

export { SHOWCASE_MIGRATIONS };

export const showcaseServerPlugin = defineServerPlugin({
  id: SHOWCASE_PLUGIN_ID,
  name: "Product Showcase & Landing Pages",
  version: "1.0.0",
  description:
    "Showcase apps and products with landing pages, screenshot galleries, multi-platform download buttons, optional homepage takeover, and a JSON Feed 1.1 catalog",
  defaultEnabled: true,
  inject: { required: ["db", "router"], optional: ["mcp"] },
  migrations: SHOWCASE_MIGRATIONS,
  ownedTables: SHOWCASE_OWNED_TABLES,
  apply(ctx) {
    registerShowcaseServerErrors();
    const dbService = ctx.require("db");
    const router = ctx.require("router");

    const mcpService = typeof ctx.service === "function" ? ctx.service("mcp") : undefined;
    if (mcpService) {
      for (const tool of SHOWCASE_MCP_TOOLS) {
        ctx.onDispose(mcpService.registerTool(tool));
      }
    } else if (typeof ctx.inject === "function") {
      ctx.inject(["mcp"], (mCtx) => {
        const mcp = mCtx.require("mcp");
        for (const tool of SHOWCASE_MCP_TOOLS) {
          mCtx.onDispose(mcp.registerTool(tool));
        }
      });
    }

    ctx.onDispose(
      router.route("/v1/admin/showcase", createShowcaseAdminRoutes(() => dbService.raw) as never),
    );
    ctx.onDispose(
      router.route("/v1/showcase", createShowcasePublicRoutes(() => dbService.raw) as never),
    );
  },
});

export default showcaseServerPlugin;
