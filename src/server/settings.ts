import type { RinD1Database } from "@openrin/contracts";
import type { UpdateShowcaseHomeSettingsInput } from "../lib/schemas.ts";
import {
  DEFAULT_SHOWCASE_HOME_SETTINGS,
  parseShowcaseHomeSettings,
  SHOWCASE_HOME_SETTING_KEY,
  type ShowcaseHomeSettings,
} from "../lib/types.ts";

function isMissingSiteSettingsError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /no such table:\s*site_settings/i.test(msg);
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
  const previous = await readShowcaseHomeSettings(db);
  const next = parseShowcaseHomeSettings({
    mode: patch.mode ?? previous.mode,
    productSlug: patch.productSlug !== undefined ? patch.productSlug : previous.productSlug,
    feedTitle: patch.feedTitle !== undefined ? patch.feedTitle : previous.feedTitle,
    feedDescription:
      patch.feedDescription !== undefined ? patch.feedDescription : previous.feedDescription,
  });

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO site_settings (key, value_json, is_public, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         is_public = 1,
         updated_at = excluded.updated_at`,
    )
    .bind(SHOWCASE_HOME_SETTING_KEY, JSON.stringify(next), now)
    .run();

  const homeChanged = previous.mode !== next.mode || previous.productSlug !== next.productSlug;
  return { settings: next, previous, homeChanged };
}
