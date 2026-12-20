import { defineAdminPlugin } from "@openrin/plugin-kernel/admin";
import { LayoutGrid } from "lucide-vue-next";
import { loadShowcaseAdminLocale } from "./i18n/admin-async.ts";
import { SHOWCASE_PLUGIN_ID } from "./lib/types.ts";

const NAV_LABELS: Readonly<Record<string, string>> = {
  en: "Product Showcase",
  "zh-CN": "产品展示",
  "zh-TW": "產品展示",
  ja: "プロダクト紹介",
};

export const showcaseAdminPlugin = defineAdminPlugin({
  id: SHOWCASE_PLUGIN_ID,
  inject: ["admin"],
  apply(ctx) {
    const admin = ctx.require("admin");
    for (const [locale, label] of Object.entries(NAV_LABELS)) {
      ctx.onDispose(admin.addMessages(locale, { showcase: { nav: label } }));
    }
    ctx.onDispose(admin.addLocaleLoader(loadShowcaseAdminLocale));
    ctx.onDispose(
      admin.addRoute({
        path: "/showcase",
        name: "showcase",
        component: () => import("./admin/ShowcasePage.vue"),
        meta: {
          titleKey: "showcase.nav",
          permission: "site:manage",
          skeleton: "list",
          featureId: SHOWCASE_PLUGIN_ID,
        },
      }),
    );
    ctx.onDispose(
      admin.addNavItem({
        id: "showcase",
        labelKey: "showcase.nav",
        to: "/showcase",
        icon: LayoutGrid,
        section: "content",
        order: 44,
        permission: "site:manage",
        featureId: SHOWCASE_PLUGIN_ID,
      }),
    );
  },
});

export default showcaseAdminPlugin;
