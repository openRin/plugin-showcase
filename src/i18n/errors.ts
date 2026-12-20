import type { SupportedLocale } from "@openrin/contracts/lite";
import type { AssertExactFlatKeys } from "@openrin/i18n";
import { registerServerErrors } from "@openrin/i18n/errors";

const ERRORS_EN = {
  "showcase.invalidPayload": "Invalid showcase product payload",
  "showcase.invalidId": "Invalid showcase product ID",
  "showcase.invalidSlug": "Invalid showcase product slug",
  "showcase.notFound": "Showcase product not found",
  "showcase.duplicateSlug": "A product with this slug already exists",
  "showcase.invalidSettings": "Invalid showcase settings payload",
} as const;

export type ShowcaseServerErrorKey = keyof typeof ERRORS_EN;

const ERRORS_ZH_CN = {
  "showcase.invalidPayload": "产品参数无效",
  "showcase.invalidId": "无效的产品 ID",
  "showcase.invalidSlug": "无效的产品 Slug",
  "showcase.notFound": "未找到该产品",
  "showcase.duplicateSlug": "已存在相同 Slug 的产品",
  "showcase.invalidSettings": "展示设置参数无效",
} as const;

const ERRORS_ZH_TW = {
  "showcase.invalidPayload": "產品參數無效",
  "showcase.invalidId": "無效的產品 ID",
  "showcase.invalidSlug": "無效的產品 Slug",
  "showcase.notFound": "找不到該產品",
  "showcase.duplicateSlug": "已存在相同 Slug 的產品",
  "showcase.invalidSettings": "展示設定參數無效",
} as const;

const ERRORS_JA = {
  "showcase.invalidPayload": "プロダクトのパラメータが無効です",
  "showcase.invalidId": "無効なプロダクト ID です",
  "showcase.invalidSlug": "無効なプロダクトスラッグです",
  "showcase.notFound": "プロダクトが見つかりません",
  "showcase.duplicateSlug": "同じスラッグのプロダクトが既に存在します",
  "showcase.invalidSettings": "表示設定のパラメータが無効です",
} as const;

type _AssertZhCn = AssertExactFlatKeys<typeof ERRORS_EN, typeof ERRORS_ZH_CN>;
type _AssertZhTw = AssertExactFlatKeys<typeof ERRORS_EN, typeof ERRORS_ZH_TW>;
type _AssertJa = AssertExactFlatKeys<typeof ERRORS_EN, typeof ERRORS_JA>;
export type _ShowcaseErrorParity = [_AssertZhCn, _AssertZhTw, _AssertJa];

declare module "@openrin/i18n" {
  interface ServerErrorKeyRegistry extends Record<ShowcaseServerErrorKey, true> {}
}

export const SHOWCASE_SERVER_ERRORS: Record<
  SupportedLocale,
  Record<ShowcaseServerErrorKey, string>
> = {
  en: ERRORS_EN,
  "zh-CN": ERRORS_ZH_CN,
  "zh-TW": ERRORS_ZH_TW,
  ja: ERRORS_JA,
};

let registered = false;

export function registerShowcaseServerErrors(): void {
  if (registered) return;
  registered = true;
  registerServerErrors("en", ERRORS_EN);
  registerServerErrors("zh-CN", ERRORS_ZH_CN);
  registerServerErrors("zh-TW", ERRORS_ZH_TW);
  registerServerErrors("ja", ERRORS_JA);
}
