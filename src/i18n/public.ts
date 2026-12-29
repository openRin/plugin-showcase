import { type AssertExactFlatKeys, registerTranslations } from "@openrin/i18n";

const PUBLIC_NAV_EN = {
  nav: {
    apps: "Apps",
  },
} as const;

const PUBLIC_NAV_ZH_CN = {
  nav: {
    apps: "产品",
  },
} as const;

const PUBLIC_NAV_ZH_TW = {
  nav: {
    apps: "產品",
  },
} as const;

const PUBLIC_NAV_JA = {
  nav: {
    apps: "アプリ",
  },
} as const;

const COPY_EN = {
  galleryTitle: "Apps & Products",
  emptyTitle: "No products yet",
  emptyDesc: "Published products will appear here once added.",
  featuresTitle: "Highlights",
  screenshotsTitle: "Preview",
  detailsTitle: "Details & Changelog",
  backToApps: "All apps",
  viewProduct: "Explore",
  platformsCount: "{count} platforms",
} as const;

const COPY_ZH_CN = {
  galleryTitle: "产品与作品",
  emptyTitle: "暂无产品",
  emptyDesc: "发布产品后将展示在这里。",
  featuresTitle: "核心亮点",
  screenshotsTitle: "界面预览",
  detailsTitle: "详情与更新日志",
  backToApps: "全部产品",
  viewProduct: "了解详情",
  platformsCount: "{count} 个平台",
} as const;

const COPY_ZH_TW = {
  galleryTitle: "產品與作品",
  emptyTitle: "尚無產品",
  emptyDesc: "發佈產品後將顯示於此。",
  featuresTitle: "核心亮點",
  screenshotsTitle: "介面預覽",
  detailsTitle: "詳情與更新日誌",
  backToApps: "全部產品",
  viewProduct: "瞭解詳情",
  platformsCount: "{count} 個平台",
} as const;

const COPY_JA = {
  galleryTitle: "アプリ・プロダクト",
  emptyTitle: "プロダクトはまだありません",
  emptyDesc: "公開されたプロダクトがここに表示されます。",
  featuresTitle: "主な特徴",
  screenshotsTitle: "プレビュー",
  detailsTitle: "詳細・更新履歴",
  backToApps: "一覧へ戻る",
  viewProduct: "詳細を見る",
  platformsCount: "{count} プラットフォーム",
} as const;

type _AssertNavZhCn = AssertExactFlatKeys<typeof PUBLIC_NAV_EN.nav, typeof PUBLIC_NAV_ZH_CN.nav>;
type _AssertNavZhTw = AssertExactFlatKeys<typeof PUBLIC_NAV_EN.nav, typeof PUBLIC_NAV_ZH_TW.nav>;
type _AssertNavJa = AssertExactFlatKeys<typeof PUBLIC_NAV_EN.nav, typeof PUBLIC_NAV_JA.nav>;
type _AssertCopyZhCn = AssertExactFlatKeys<typeof COPY_EN, typeof COPY_ZH_CN>;
type _AssertCopyZhTw = AssertExactFlatKeys<typeof COPY_EN, typeof COPY_ZH_TW>;
type _AssertCopyJa = AssertExactFlatKeys<typeof COPY_EN, typeof COPY_JA>;
export type _ShowcasePublicI18nParity = [
  _AssertNavZhCn,
  _AssertNavZhTw,
  _AssertNavJa,
  _AssertCopyZhCn,
  _AssertCopyZhTw,
  _AssertCopyJa,
];

let registered = false;

export function registerShowcasePublicI18n(): void {
  if (registered) return;
  registered = true;
  registerTranslations("en", PUBLIC_NAV_EN);
  registerTranslations("zh-CN", PUBLIC_NAV_ZH_CN);
  registerTranslations("zh-TW", PUBLIC_NAV_ZH_TW);
  registerTranslations("ja", PUBLIC_NAV_JA);
}

export function getShowcasePublicCopy(locale: string) {
  switch (locale) {
    case "en":
      return COPY_EN;
    case "zh-TW":
      return COPY_ZH_TW;
    case "ja":
      return COPY_JA;
    default:
      return COPY_ZH_CN;
  }
}

export function getShowcaseNavLabel(locale: string): string {
  switch (locale) {
    case "en":
      return PUBLIC_NAV_EN.nav.apps;
    case "zh-TW":
      return PUBLIC_NAV_ZH_TW.nav.apps;
    case "ja":
      return PUBLIC_NAV_JA.nav.apps;
    default:
      return PUBLIC_NAV_ZH_CN.nav.apps;
  }
}
