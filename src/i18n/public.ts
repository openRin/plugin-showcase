import { registerTranslations } from "@openrin/i18n";

const PUBLIC_EN = {
  nav: {
    apps: "Apps",
  },
  showcase: {
    galleryTitle: "Apps & Products",
    emptyTitle: "No products yet",
    emptyDesc: "Published products will appear here once added.",
    featuresTitle: "Highlights",
    screenshotsTitle: "Preview",
    detailsTitle: "Details & Changelog",
    backToApps: "All apps",
    viewProduct: "Explore",
    platformsCount: "{count} platforms",
  },
} as const;

const PUBLIC_ZH_CN = {
  nav: {
    apps: "产品",
  },
  showcase: {
    galleryTitle: "产品与作品",
    emptyTitle: "暂无产品",
    emptyDesc: "发布产品后将展示在这里。",
    featuresTitle: "核心亮点",
    screenshotsTitle: "界面预览",
    detailsTitle: "详情与更新日志",
    backToApps: "全部产品",
    viewProduct: "了解详情",
    platformsCount: "{count} 个平台",
  },
} as const;

const PUBLIC_ZH_TW = {
  nav: {
    apps: "產品",
  },
  showcase: {
    galleryTitle: "產品與作品",
    emptyTitle: "尚無產品",
    emptyDesc: "發佈產品後將顯示於此。",
    featuresTitle: "核心亮點",
    screenshotsTitle: "介面預覽",
    detailsTitle: "詳情與更新日誌",
    backToApps: "全部產品",
    viewProduct: "瞭解詳情",
    platformsCount: "{count} 個平台",
  },
} as const;

const PUBLIC_JA = {
  nav: {
    apps: "アプリ",
  },
  showcase: {
    galleryTitle: "アプリ・プロダクト",
    emptyTitle: "プロダクトはまだありません",
    emptyDesc: "公開されたプロダクトがここに表示されます。",
    featuresTitle: "主な特徴",
    screenshotsTitle: "プレビュー",
    detailsTitle: "詳細・更新履歴",
    backToApps: "一覧へ戻る",
    viewProduct: "詳細を見る",
    platformsCount: "{count} プラットフォーム",
  },
} as const;

let registered = false;

export function registerShowcasePublicI18n(): void {
  if (registered) return;
  registered = true;
  registerTranslations("en", PUBLIC_EN);
  registerTranslations("zh-CN", PUBLIC_ZH_CN);
  registerTranslations("zh-TW", PUBLIC_ZH_TW);
  registerTranslations("ja", PUBLIC_JA);
}

export function getShowcasePublicCopy(locale: string) {
  switch (locale) {
    case "en":
      return PUBLIC_EN.showcase;
    case "zh-TW":
      return PUBLIC_ZH_TW.showcase;
    case "ja":
      return PUBLIC_JA.showcase;
    default:
      return PUBLIC_ZH_CN.showcase;
  }
}

export function getShowcaseNavLabel(locale: string): string {
  switch (locale) {
    case "en":
      return PUBLIC_EN.nav.apps;
    case "zh-TW":
      return PUBLIC_ZH_TW.nav.apps;
    case "ja":
      return PUBLIC_JA.nav.apps;
    default:
      return PUBLIC_ZH_CN.nav.apps;
  }
}
