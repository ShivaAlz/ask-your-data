import {
  AthenaClient,
  StartQueryExecutionCommand,
  GetQueryExecutionCommand,
  GetQueryResultsCommand,
  type ColumnInfo,
} from "@aws-sdk/client-athena";

const REGION = process.env.AWS_REGION ?? "eu-central-1";
const DATABASE = "ask_your_data";
const WORKGROUP = process.env.ATHENA_WORKGROUP ?? "primary";
const OUTPUT_LOCATION = process.env.ATHENA_OUTPUT ?? "s3://ask-your-data-shiva-2026/athena-results/ask/";
const TIMEOUT_MS = 20_000;

const athena = new AthenaClient({ region: REGION });

export type Cell = string | number | null;
export type ResultRow = Record<string, Cell>;
export type QueryResult = { columns: string[]; rows: ResultRow[]; scannedBytes: number };

const NUMERIC_TYPES = new Set(["tinyint", "smallint", "integer", "bigint", "double", "float", "real", "decimal"]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class QueryFailedError extends Error {}

const waitForQuery = async (id: string): Promise<number> => {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { QueryExecution } = await athena.send(new GetQueryExecutionCommand({ QueryExecutionId: id }));
    const state = QueryExecution?.Status?.State;
    if (state === "SUCCEEDED") return QueryExecution?.Statistics?.DataScannedInBytes ?? 0;
    if (state === "FAILED" || state === "CANCELLED") {
      throw new QueryFailedError(QueryExecution?.Status?.StateChangeReason ?? "The query failed.");
    }
    await sleep(400);
  }
  throw new QueryFailedError("The query took too long.");
};

const toCell = (value: string | undefined, column: ColumnInfo): Cell => {
  if (value === undefined || value === "") return null;
  return NUMERIC_TYPES.has(column.Type ?? "") ? Number(value) : value;
};

export const runQuery = async (sql: string): Promise<QueryResult> => {
  const { QueryExecutionId } = await athena.send(
    new StartQueryExecutionCommand({
      QueryString: sql,
      WorkGroup: WORKGROUP,
      QueryExecutionContext: { Database: DATABASE },
      ResultConfiguration: { OutputLocation: OUTPUT_LOCATION },
    }),
  );
  if (!QueryExecutionId) throw new QueryFailedError("Athena did not return a query id.");

  const scannedBytes = await waitForQuery(QueryExecutionId);

  // Results are capped at 200 rows by the SQL check, so one page (max 1000) is enough.
  const { ResultSet } = await athena.send(new GetQueryResultsCommand({ QueryExecutionId, MaxResults: 1000 }));
  const columnInfo = ResultSet?.ResultSetMetadata?.ColumnInfo ?? [];
  const columns = columnInfo.map((c, i) => c.Name ?? `col${i}`);
  const rows = (ResultSet?.Rows ?? []).slice(1).map((row) =>
    Object.fromEntries(columnInfo.map((c, i) => [columns[i], toCell(row.Data?.[i]?.VarCharValue, c)])),
  );
  return { columns, rows, scannedBytes };
};
