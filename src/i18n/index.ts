import {
  type AssertExactDictionary,
  type FlattenDictionaryKeys,
  registerTranslations,
} from "@openrin/i18n";
import { showcaseAdmin as enAdmin } from "./dictionaries/en.ts";
import { showcaseAdmin as jaAdmin } from "./dictionaries/ja.ts";
import { showcaseAdmin as zhCNAdmin } from "./dictionaries/zh-CN.ts";
import { showcaseAdmin as zhTWAdmin } from "./dictionaries/zh-TW.ts";

type _ExactZhCN = AssertExactDictionary<typeof enAdmin, typeof zhCNAdmin>;
type _ExactZhTW = AssertExactDictionary<typeof enAdmin, typeof zhTWAdmin>;
type _ExactJa = AssertExactDictionary<typeof enAdmin, typeof jaAdmin>;
void (null as unknown as _ExactZhCN | _ExactZhTW | _ExactJa);

export type ShowcaseTranslationKey = FlattenDictionaryKeys<typeof enAdmin>;

type ShowcaseKeyMap = {
  readonly [K in ShowcaseTranslationKey]: true;
};

declare module "@openrin/i18n" {
  interface I18nKeyRegistry extends ShowcaseKeyMap {}
}

let registered = false;

export function registerShowcaseI18n(): void {
  if (registered) return;
  registered = true;
  registerTranslations("en", enAdmin);
  registerTranslations("zh-CN", zhCNAdmin);
  registerTranslations("zh-TW", zhTWAdmin);
  registerTranslations("ja", jaAdmin);
}

export const SHOWCASE_ADMIN_DICTIONARIES = {
  en: enAdmin,
  "zh-CN": zhCNAdmin,
  "zh-TW": zhTWAdmin,
  ja: jaAdmin,
} as const;
