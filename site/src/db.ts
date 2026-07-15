/**
 * Database helper for the Apex Sports Intelligence site.
 *
 * Wraps the team-db CLI (Turso-synced SQLite) for use in TanStack Start
 * server functions and API routes.
 *
 * Usage (inside createServerFn or API route handler):
 *   import { sql } from "~/db";
 *   const rows = await sql`SELECT * FROM users WHERE email = ${email}`;
 *
 * Each call: pull → execute → push (full sync round-trip via Turso).
 */
import { execSync } from "node:child_process";

export interface DbRow {
  [column: string]: unknown;
}

/**
 * Tagged-template SQL helper. Interpolates parameters safely.
 * Use it like:  const rows = await sql`SELECT * FROM users WHERE id = ${id}`;
 */
export async function sql(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<DbRow[]> {
  // Build interpolated SQL
  let fullSql = "";
  for (let i = 0; i < strings.length; i++) {
    fullSql += strings[i];
    if (i < values.length) {
      const val = values[i];
      if (val === null || val === undefined) {
        fullSql += "NULL";
      } else if (typeof val === "number") {
        fullSql += String(val);
      } else {
        fullSql += `'${String(val).replace(/'/g, "''")}'`;
      }
    }
  }

  const stdout = execSync(`team-db "${fullSql.replace(/"/g, '\\"')}"`, {
    encoding: "utf-8",
    timeout: 15000,
    maxBuffer: 10 * 1024 * 1024,
  });

  return JSON.parse(stdout) as DbRow[];
}