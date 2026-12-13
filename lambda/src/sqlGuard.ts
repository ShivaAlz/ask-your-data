// Checks the SQL Claude wrote before it reaches Athena.
// The IAM role and the Athena workgroup limits are the real walls; this check stops the obvious cases early
// and gives the user a clear message.

import { VIEW } from "./prompt.js";

export const MAX_ROWS = 200;

const FORBIDDEN = /\b(insert|update|delete|drop|create|alter|unload|msck|grant|revoke|call|prepare|execute|describe|show|merge|vacuum|optimize|truncate|use)\b/i;
const ALLOWED_TABLES = new Set([VIEW, "autism_prevalence"]);

export class UnsafeSqlError extends Error {}

const cteNames = (sql: string): Set<string> => {
  const names = new Set<string>();
  for (const match of sql.matchAll(/(?:\bwith|,)\s*([a-z_][a-z0-9_]*)\s+as\s*\(/gi)) {
    names.add(match[1].toLowerCase());
  }
  return names;
};

const capLimit = (sql: string): string => {
  const limit = sql.match(/\blimit\s+(\d+)\s*$/i);
  if (!limit) return `${sql}\nLIMIT ${MAX_ROWS}`;
  const capped = Math.min(Number(limit[1]), MAX_ROWS);
  return sql.slice(0, limit.index) + `LIMIT ${capped}`;
};

export const checkSql = (raw: string): string => {
  const sql = raw.trim().replace(/;\s*$/, "");

  if (!/^(select|with)\b/i.test(sql)) throw new UnsafeSqlError("Only SELECT queries are allowed.");
  if (sql.includes(";")) throw new UnsafeSqlError("Only one statement is allowed.");
  if (/--|\/\*/.test(sql)) throw new UnsafeSqlError("Comments are not allowed in the query.");
  if (FORBIDDEN.test(sql.replace(/'[^']*'/g, "''"))) throw new UnsafeSqlError("The query uses a keyword that is not allowed.");

  const ctes = cteNames(sql);
  for (const match of sql.matchAll(/\b(?:from|join)\s+([a-z_"][a-z0-9_."]*)/gi)) {
    const table = match[1].replaceAll('"', "").toLowerCase();
    if (!ALLOWED_TABLES.has(table) && !ctes.has(table)) {
      throw new UnsafeSqlError(`The query may only read ${VIEW}.`);
    }
  }

  return capLimit(sql);
};
