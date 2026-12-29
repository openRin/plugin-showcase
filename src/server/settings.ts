import type { RinD1Database } from "@openrin/contracts";
import { isStoredJsonUnchanged, upsertSiteSettingsWithEpochBump } from "@openrin/core";
import type { UpdateShowcaseHomeSettingsInput } from "../lib/schemas.ts";
import {
  DEFAULT_SHOWCASE_HOME_SETTINGS,
  parseShowcaseHomeSettings,
  SHOWCASE_HOME_SETTING_KEY,
  type ShowcaseHomeSettings,
} from "../lib/types.ts";

function isMissingSiteSettingsError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /no such table:\s*(?:main\.)?site_settings/i.test(msg);
}

export async function readShowcaseHomeSettings(db: RinD1Database): Promise<ShowcaseHomeSettings> {
  try {
    const row = await db
      .prepare("SELECT value_json FROM site_settings WHERE key = ? LIMIT 1")
      .bind(SHOWCASE_HOME_SETTING_KEY)
      .first<{ value_json?: string }>();
    if (!row?.value_json) return { ...DEFAULT_SHOWCASE_HOME_SETTINGS };
    const parsed = JSON.parse(row.value_json) as unknown;
    return parseShowcaseHomeSettings(parsed);
  } catch (err) {
    if (isMissingSiteSettingsError(err) || err instanceof SyntaxError) {
      return { ...DEFAULT_SHOWCASE_HOME_SETTINGS };
    }
    throw err;
  }
}

export async function readSiteMetaForFeed(
  db: RinD1Database,
): Promise<{ title: string; description: string }> {
  try {
    const res = await db
      .prepare(
        "SELECT key, value_json FROM site_settings WHERE key IN ('site.name', 'site.description')",
      )
      .all<{ key: string; value_json: string }>();
    let title = "Apps";
    let description = "";
    for (const row of res.results ?? []) {
      try {
        const val = JSON.parse(row.value_json) as unknown;
        if (typeof val === "string") {
          if (row.key === "site.name" && val.trim()) title = val.trim();
          if (row.key === "site.description" && val.trim()) description = val.trim();
        }
      } catch {
        // Ignore malformed site meta row
      }
    }
    return { title, description };
  } catch (err) {
    if (isMissingSiteSettingsError(err)) {
      return { title: "Apps", description: "" };
    }
    throw err;
  }
}

export async function writeShowcaseHomeSettings(
  db: RinD1Database,
  patch: UpdateShowcaseHomeSettingsInput,
): Promise<{
  settings: ShowcaseHomeSettings;
  previous: ShowcaseHomeSettings;
  homeChanged: boolean;
}> {
  let existingRaw: string | undefined;
  try {
    const row = await db
      .prepare("SELECT value_json FROM site_settings WHERE key = ? LIMIT 1")
      .bind(SHOWCASE_HOME_SETTING_KEY)
      .first<{ value_json?: string }>();
    existingRaw = row?.value_json;
  } catch (err) {
    if (!isMissingSiteSettingsError(err)) throw err;
  }

  let parsedExisting: unknown;
  if (existingRaw) {
    try {
      parsedExisting = JSON.parse(existingRaw) as unknown;
    } catch {
      parsedExisting = undefined;
    }
  }
  const previous = parseShowcaseHomeSettings(parsedExisting);
  const next = parseShowcaseHomeSettings({
    mode: patch.mode ?? previous.mode,
    productSlug: patch.productSlug !== undefined ? patch.productSlug : previous.productSlug,
    feedTitle: patch.feedTitle !== undefined ? patch.feedTitle : previous.feedTitle,
    feedDescription:
      patch.feedDescription !== undefined ? patch.feedDescription : previous.feedDescription,
  });

  if (isStoredJsonUnchanged(existingRaw, next)) {
    return { settings: next, previous, homeChanged: false };
  }

  await upsertSiteSettingsWithEpochBump(db as unknown as D1Database, [
    { key: SHOWCASE_HOME_SETTING_KEY, value: next, isPublic: true },
  ]);

  const homeChanged = previous.mode !== next.mode || previous.productSlug !== next.productSlug;
  return { settings: next, previous, homeChanged };
}
