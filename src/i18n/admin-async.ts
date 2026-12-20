import type { TranslationSections } from "@openrin/i18n/async";
import type {} from "./index.ts";

export async function loadShowcaseAdminLocale(locale: string): Promise<TranslationSections> {
  switch (locale) {
    case "zh-TW":
      return (await import("./dictionaries/zh-TW.ts")).showcaseAdmin;
    case "en":
      return (await import("./dictionaries/en.ts")).showcaseAdmin;
    case "ja":
      return (await import("./dictionaries/ja.ts")).showcaseAdmin;
    default:
      return (await import("./dictionaries/zh-CN.ts")).showcaseAdmin;
  }
}
