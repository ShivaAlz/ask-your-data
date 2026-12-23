import { memo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { Legend } from "../components/Legend";
import { useChartColors } from "../components/useChartColors";
import type { ComparisonRow } from "../data/aggregate";

type DecadeLineProps = {
  title: string;
  subtitle: string;
  rows: ComparisonRow[];
  valueLabel: string;
  focusLabel: string;
  showComparison: boolean;
};

// Used for both "prevalence by decade" and "male:female ratio by decade".
// With regions highlighted it draws the highlighted line in blue over a gray all-studies line.
export const DecadeLine = memo(({ title, subtitle, rows, valueLabel, focusLabel, showComparison }: DecadeLineProps) => {
  const colors = useChartColors();
  const dot = (color: string) => ({ r: 4, fill: color, stroke: colors.surface, strokeWidth: 2 });

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      rows={rows.filter((row) => row.focus != null)}
      columns={[
        { label: "Decade", value: (row) => row.key },
        { label: valueLabel, value: (row) => row.focus ?? "–", numeric: true },
        { label: "Studies", value: (row) => row.focusStudies, numeric: true },
      ]}
    >
      {showComparison && (
        <Legend
          items={[
            { label: focusLabel, color: colors.series, shape: "line" },
            { label: "All studies", color: colors.context, shape: "line" },
          ]}
        />
      )}
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={rows} margin={{ top: 16, right: 24, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={colors.grid} vertical={false} />
          <XAxis dataKey="key" stroke={colors.axis} tick={{ fill: colors.textSecondary, fontSize: 12 }} tickLine={false} />
          <YAxis
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ stroke: colors.axis, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ComparisonRow | undefined;
              if (!active || !row) return null;
              const lines = showComparison
                ? [
                    { label: focusLabel, value: row.focus == null ? "no studies" : `${row.focus} (${row.focusStudies})` },
                    { label: "All studies", value: `${row.all} (${row.allStudies})` },
                  ]
                : [
                    { label: valueLabel, value: row.all ?? "–" },
                    { label: "Studies", value: row.allStudies },
                  ];
              return <ChartTooltip title={row.key} lines={lines} />;
            }}
          />
          {showComparison && (
            <Line
              zIndex={390}
              type="linear"
              dataKey="all"
              stroke={colors.context}
              strokeWidth={2}
              dot={dot(colors.context)}
              activeDot={false}
              isAnimationActive={false}
            />
          )}
          <Line
            zIndex={410}
            type="linear"
            dataKey={showComparison ? "focus" : "all"}
            stroke={colors.series}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            connectNulls
            dot={dot(colors.series)}
            activeDot={{ ...dot(colors.series), r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
});
