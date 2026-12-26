import type { RinD1Database } from "@openrin/contracts";
import type { PluginMigration } from "@openrin/plugin-kernel/server";

const INIT_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS showcase_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  icon_url TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  platforms_json TEXT NOT NULL DEFAULT '[]',
  screenshots_json TEXT NOT NULL DEFAULT '[]',
  features_json TEXT NOT NULL DEFAULT '[]',
  body_md TEXT NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  include_in_feed INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_showcase_products_status_sort ON showcase_products (status, sort_order ASC, id DESC)`,
] as const;

export const SHOWCASE_OWNED_TABLES = ["showcase_products"] as const;

export const SHOWCASE_MIGRATIONS: readonly PluginMigration[] = [
  {
    name: "0001_init_showcase",
    ownedTables: SHOWCASE_OWNED_TABLES,
    sql: `${INIT_STATEMENTS.join(";\n")};`,
  },
];

const ensuredDbs = new WeakSet<object>();
const inFlightEnsures = new WeakMap<object, Promise<void>>();

async function runEnsure(db: RinD1Database): Promise<void> {
  if (typeof db.batch === "function") {
    await db.batch(INIT_STATEMENTS.map((sql) => db.prepare(sql)));
  } else {
    for (const sql of INIT_STATEMENTS) {
      await db.prepare(sql).run();
    }
  }
  ensuredDbs.add(db);
}

export async function ensureShowcaseTables(db: RinD1Database): Promise<void> {
  if (ensuredDbs.has(db)) return;
  const existing = inFlightEnsures.get(db);
  if (existing) return existing;
  const task = runEnsure(db).finally(() => {
    inFlightEnsures.delete(db);
  });
  inFlightEnsures.set(db, task);
  return task;
}

const MAX_ERROR_CAUSE_DEPTH = 5;

export function isMissingShowcaseSchemaError(err: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = err;
  for (let depth = 0; depth <= MAX_ERROR_CAUSE_DEPTH && current != null; depth += 1) {
    if (seen.has(current)) return false;
    seen.add(current);
    const msg = current instanceof Error ? current.message : String(current);
    if (/no such (?:table|column)/i.test(msg)) return true;
    current =
      typeof current === "object" && "cause" in current
        ? (current as { cause?: unknown }).cause
        : undefined;
  }
  return false;
}

export async function withShowcaseReadFallback<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isMissingShowcaseSchemaError(err)) return fallback;
    throw err;
  }
}

export async function withShowcaseSchema<T>(db: RinD1Database, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isMissingShowcaseSchemaError(err)) throw err;
    await ensureShowcaseTables(db);
    return fn();
  }
}

export default SHOWCASE_MIGRATIONS;
