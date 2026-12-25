import type { AnswerRow, ChartSpec } from "./api";

// Reads the rows and columns of an answer. No chart library in here, so the text and the table can show before it loads.

export const labelOf = (column: string) => {
  const text = column.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// Years and decades are labels, not amounts: 1999, not 1,999 or 2K.
const isYearColumn = (column?: string) => column !== undefined && /year|decade/i.test(column);

export const formatCell = (value: AnswerRow[string], column?: string) => {
  if (value === null) return "–";
  if (typeof value === "number") {
    if (isYearColumn(column) && Number.isInteger(value)) return String(value);
    return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return value;
};

export const formatTick = (value: number, column: string) =>
  isYearColumn(column) ? String(value) : value.toLocaleString("en-US", { notation: "compact" });

const isNumeric = (rows: AnswerRow[], column: string | null): column is string =>
  column !== null && rows.some((row) => typeof row[column] === "number") && rows.every((row) => row[column] === null || typeof row[column] === "number");

const hasColumn = (rows: AnswerRow[], column: string | null): column is string => column !== null && column in (rows[0] ?? {});

// Sample sizes run from hundreds to millions: a log axis keeps the small studies readable.
export const needsLogScale = (rows: AnswerRow[], column: string) => {
  const values = rows.map((row) => row[column]).filter((v): v is number => typeof v === "number");
  const min = Math.min(...values);
  return min > 0 && Math.max(...values) / min > 1000;
};

// Round ticks on a log axis: 1K, 10K, 100K, ...
export const powersOfTen = (rows: AnswerRow[], column: string) => {
  const values = rows.map((row) => row[column]).filter((v): v is number => typeof v === "number" && v > 0);
  const from = Math.floor(Math.log10(Math.min(...values)));
  const to = Math.ceil(Math.log10(Math.max(...values)));
  return Array.from({ length: to - from + 1 }, (_, i) => 10 ** (from + i));
};

export const chartHeight = (chart: ChartSpec, rows: AnswerRow[]) => {
  if (chart.type === "bar") return Math.max(160, rows.length * 28 + 24);
  return chart.type === "line" ? 300 : 320;
};

export const canDraw = (chart: ChartSpec, rows: AnswerRow[]): boolean => {
  if (rows.length === 0) return false;
  switch (chart.type) {
    case "number":
      return rows.length === 1 && isNumeric(rows, chart.y);
    case "bar":
    case "line":
      return hasColumn(rows, chart.x) && isNumeric(rows, chart.y);
    case "scatter":
      return isNumeric(rows, chart.x) && isNumeric(rows, chart.y);
    case "table":
      return false;
  }
};
