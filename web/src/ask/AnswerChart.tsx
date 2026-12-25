import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import { chartHeight, formatCell, formatTick, labelOf, needsLogScale, powersOfTen } from "./answerData";
import type { AnswerRow, ChartSpec } from "./api";

// Draws whatever chart Claude picked, from column names it chose. Falls back to the table
// (shown by the caller) when the columns don't fit the chart type.

const TooltipFor = ({ row, x, y, extra }: { row: AnswerRow; x: string; y: string; extra: string[] }) => (
  <ChartTooltip
    title={`${labelOf(x)}: ${formatCell(row[x], x)}`}
    lines={[y, ...extra].map((column) => ({ label: labelOf(column), value: formatCell(row[column], column) }))}
  />
);

type AnswerChartProps = { chart: ChartSpec; rows: AnswerRow[]; columns: string[] };

export const AnswerChart = ({ chart, rows, columns }: AnswerChartProps) => {
  const colors = useChartColors();
  const x = chart.x ?? "";
  const y = chart.y ?? "";
  const extra = columns.filter((column) => column !== x && column !== y).slice(0, 3);
  const axisProps = { stroke: colors.axis, tick: { fill: colors.textSecondary, fontSize: 12 }, tickLine: false };

  if (chart.type === "bar") {
    return (
      <ResponsiveContainer width="100%" height={chartHeight(chart, rows)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors.grid} horizontal={false} />
          <XAxis type="number" hide />
          <YAxis type="category" dataKey={x} width={140} {...axisProps} interval={0} />
          <Tooltip
            cursor={{ fill: colors.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as AnswerRow | undefined;
              return active && row ? <TooltipFor row={row} x={x} y={y} extra={extra} /> : null;
            }}
          />
          <Bar dataKey={y} fill={colors.series} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey={y} position="right" fill={colors.textSecondary} fontSize={12} formatter={(v) => formatCell(v as number, y)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (chart.type === "line") {
    return (
      <ResponsiveContainer width="100%" height={chartHeight(chart, rows)}>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors.grid} vertical={false} />
          <XAxis dataKey={x} {...axisProps} />
          <YAxis width={44} {...axisProps} axisLine={false} />
          <Tooltip
            cursor={{ stroke: colors.axis }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as AnswerRow | undefined;
              return active && row ? <TooltipFor row={row} x={x} y={y} extra={extra} /> : null;
            }}
          />
          <Line
            type="linear"
            dataKey={y}
            stroke={colors.series}
            strokeWidth={2}
            dot={{ r: 4, fill: colors.series, stroke: colors.surface, strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  // scatter
  const logX = needsLogScale(rows, x);
  const logY = needsLogScale(rows, y);
  const xTicks = logX ? powersOfTen(rows, x) : undefined;
  const yTicks = logY ? powersOfTen(rows, y) : undefined;
  return (
    <ResponsiveContainer width="100%" height={chartHeight(chart, rows)}>
      <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
        <CartesianGrid stroke={colors.grid} />
        <XAxis
          type="number"
          dataKey={x}
          name={labelOf(x)}
          scale={logX ? "log" : "auto"}
          domain={xTicks ? [xTicks[0], xTicks[xTicks.length - 1]] : ["dataMin", "dataMax"]}
          ticks={xTicks}
          tickFormatter={(v: number) => formatTick(v, x)}
          {...axisProps}
        />
        <YAxis
          type="number"
          dataKey={y}
          name={labelOf(y)}
          scale={logY ? "log" : "auto"}
          domain={yTicks ? [yTicks[0], yTicks[yTicks.length - 1]] : [0, "auto"]}
          ticks={yTicks}
          width={44}
          {...axisProps}
          axisLine={false}
        />
        <Tooltip
          cursor={false}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as AnswerRow | undefined;
            return active && row ? <TooltipFor row={row} x={x} y={y} extra={extra} /> : null;
          }}
        />
        <Scatter data={rows} fill={colors.series} fillOpacity={0.75} stroke={colors.surface} strokeWidth={1} isAnimationActive={false} />
      </ScatterChart>
    </ResponsiveContainer>
  );
};
