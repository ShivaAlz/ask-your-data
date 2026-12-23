import { memo } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { Legend } from "../components/Legend";
import { useChartColors } from "../components/useChartColors";
import type { ComparisonRow } from "../data/aggregate";

type SampleSizeBarsProps = {
  rows: ComparisonRow[];
  focusLabel: string;
  showComparison: boolean;
};

const takeaway = (rows: ComparisonRow[], showComparison: boolean) => {
  const values = rows.map((row) => (showComparison ? row.focus : row.all)).filter((v): v is number => v != null);
  if (values.length < 2) return "Small studies vs large studies";
  return values[0] > values[values.length - 1]
    ? "Smaller studies report higher prevalence"
    : "Larger studies report higher prevalence";
};

export const SampleSizeBars = memo(({ rows, focusLabel, showComparison }: SampleSizeBarsProps) => {
  const colors = useChartColors();

  return (
    <ChartCard
      title={takeaway(rows, showComparison)}
      subtitle="Average reported cases per 1,000, by how many people a study screened"
      rows={rows}
      columns={[
        { label: "Sample size", value: (row) => row.key },
        { label: "Avg per 1,000", value: (row) => (showComparison ? row.focus : row.all) ?? "–", numeric: true },
        { label: "Studies", value: (row) => (showComparison ? row.focusStudies : row.allStudies), numeric: true },
      ]}
    >
      {showComparison && (
        <Legend
          items={[
            { label: focusLabel, color: colors.series },
            { label: "All studies", color: colors.context },
          ]}
        />
      )}
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={rows} margin={{ top: 24, right: 16, bottom: 8, left: 0 }} barGap={2}>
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
            cursor={{ fill: colors.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ComparisonRow | undefined;
              if (!active || !row) return null;
              const lines = showComparison
                ? [
                    { label: focusLabel, value: row.focus == null ? "no studies" : `${row.focus} (${row.focusStudies})` },
                    { label: "All studies", value: `${row.all} (${row.allStudies})` },
                  ]
                : [
                    { label: "Avg per 1,000", value: row.all ?? "–" },
                    { label: "Studies", value: row.allStudies },
                  ];
              return <ChartTooltip title={`Sample size ${row.key}`} lines={lines} />;
            }}
          />
          <Bar dataKey={showComparison ? "focus" : "all"} fill={colors.series} barSize={24} radius={[4, 4, 0, 0]}>
            <LabelList dataKey={showComparison ? "focus" : "all"} position="top" fill={colors.textSecondary} fontSize={12} />
          </Bar>
          {showComparison && (
            <Bar dataKey="all" fill={colors.context} barSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
});
