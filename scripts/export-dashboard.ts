// Runs every query in sql/dashboard/ on Athena and saves the rows as JSON in web/public/data/.
// The dashboard page reads these files directly, so it needs no backend and costs nothing to view.
//
// Usage (from this folder):  npm run export-dashboard
// Needs AWS credentials for the dev IAM user (aws configure) with Athena + bucket access.

import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AthenaClient,
  StartQueryExecutionCommand,
  GetQueryExecutionCommand,
  paginateGetQueryResults,
  type ColumnInfo,
  type Row,
} from "@aws-sdk/client-athena";

const REGION = "eu-central-1";
const DATABASE = "ask_your_data";
const OUTPUT_LOCATION = "s3://ask-your-data-shiva-2026/athena-results/dashboard/";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sqlDir = path.join(projectRoot, "sql", "dashboard");
const outDir = path.join(projectRoot, "web", "public", "data");

const athena = new AthenaClient({ region: REGION });

type Cell = string | number | null;
type ResultRow = { [column: string]: Cell };

const NUMERIC_TYPES = new Set(["tinyint", "smallint", "integer", "bigint", "double", "float", "real", "decimal"]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const runQuery = async (sql: string): Promise<{ id: string; scannedBytes: number }> => {
  const { QueryExecutionId } = await athena.send(
    new StartQueryExecutionCommand({
      QueryString: sql,
      QueryExecutionContext: { Database: DATABASE },
      ResultConfiguration: { OutputLocation: OUTPUT_LOCATION },
    }),
  );
  if (!QueryExecutionId) throw new Error("Athena did not return a query id");

  for (;;) {
    const { QueryExecution } = await athena.send(new GetQueryExecutionCommand({ QueryExecutionId }));
    const state = QueryExecution?.Status?.State;
    if (state === "SUCCEEDED") {
      return { id: QueryExecutionId, scannedBytes: QueryExecution?.Statistics?.DataScannedInBytes ?? 0 };
    }
    if (state === "FAILED" || state === "CANCELLED") {
      throw new Error(`Query ${state}: ${QueryExecution?.Status?.StateChangeReason ?? "no reason given"}`);
    }
    await sleep(500);
  }
};

const toCell = (value: string | undefined, column: ColumnInfo): Cell => {
  if (value === undefined || value === "") return null;
  return NUMERIC_TYPES.has(column.Type ?? "") ? Number(value) : value;
};

const fetchRows = async (queryId: string): Promise<ResultRow[]> => {
  let columns: ColumnInfo[] = [];
  const rows: Row[] = [];
  for await (const page of paginateGetQueryResults({ client: athena }, { QueryExecutionId: queryId })) {
    columns = page.ResultSet?.ResultSetMetadata?.ColumnInfo ?? columns;
    rows.push(...(page.ResultSet?.Rows ?? []));
  }
  // The first row of a SELECT result is the header row.
  return rows.slice(1).map((row) =>
    Object.fromEntries(columns.map((column, i) => [column.Name ?? `col${i}`, toCell(row.Data?.[i]?.VarCharValue, column)])),
  );
};

const main = async () => {
  await mkdir(outDir, { recursive: true });
  const files = (await readdir(sqlDir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    const sql = (await readFile(path.join(sqlDir, file), "utf8")).trim().replace(/;$/, "");
    const { id, scannedBytes } = await runQuery(sql);
    const rows = await fetchRows(id);
    const name = file.replace(/^\d+_/, "").replace(/\.sql$/, "");
    const outFile = path.join(outDir, `${name}.json`);
    await writeFile(outFile, JSON.stringify({ query: file, generatedAt: new Date().toISOString(), rows }, null, 2));
    console.log(`${file.padEnd(24)} ${String(rows.length).padStart(4)} rows  ${(scannedBytes / 1024).toFixed(1)} KB scanned  -> web/public/data/${name}.json`);
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
