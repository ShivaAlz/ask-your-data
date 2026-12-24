import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { Legend } from "../components/Legend";
import { useChartColors } from "../components/useChartColors";
import type { FactorContribution } from "../data/useModelResults";

type Row = FactorContribution & { alone: number; added: number };

const asPercent = (value: number) => `${Math.round(value * 100)}%`;

export const FactorBars = ({ factors }: { factors: FactorContribution[] }) => {
  const colors = useChartColors();
  // Small negative values are noise from cross-validation; show them as 0.
  const rows: Row[] = factors.map((f) => ({
    ...f,
    alone: Math.max(0, f.r2_alone),
    added: Math.max(0, f.r2_lost_when_dropped),
  }));

  return (
    <ChartCard
      title={`${factors[0].factor} matters most, and the diagnostic criterion adds nothing once year is known`}
      subtitle="How much of the differences each factor explains on its own, and how much is lost when it is left out of the full model (cross-validated R²)"
      rows={rows}
      columns={[
        { label: "Factor", value: (row) => row.factor },
        { label: "Explains on its own", value: (row) => asPercent(row.r2_alone), numeric: true },
        { label: "Lost when left out", value: (row) => asPercent(row.r2_lost_when_dropped), numeric: true },
      ]}
    >
      <Legend
        items={[
          { label: "On its own", color: colors.context },
          { label: "Lost when left out of the full model", color: colors.series },
        ]}
      />
      <ResponsiveContainer width="100%" height={rows.length * 56 + 16}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }} barGap={2}>
          <CartesianGrid stroke={colors.grid} horizontal={false} />
          <XAxis type="number" domain={[0, 0.5]} hide />
          <YAxis
            type="category"
            dataKey="factor"
            width={150}
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: colors.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined;
              if (!active || !row) return null;
              return (
                <ChartTooltip
                  title={row.factor}
                  lines={[
                    { label: "On its own", value: asPercent(row.r2_alone) },
                    { label: "Lost when left out", value: asPercent(row.r2_lost_when_dropped) },
                  ]}
                />
              );
            }}
          />
          {/* Recharts leaves out the label of a bar without a width, so a 0 gets one pixel. */}
          <Bar dataKey="alone" fill={colors.context} minPointSize={1} barSize={14} radius={[0, 4, 4, 0]}>
            <LabelList dataKey="alone" position="right" fill={colors.textSecondary} fontSize={12} formatter={(v) => asPercent(Number(v))} />
          </Bar>
          <Bar dataKey="added" fill={colors.series} minPointSize={1} barSize={14} radius={[0, 4, 4, 0]}>
            <LabelList dataKey="added" position="right" fill={colors.textSecondary} fontSize={12} formatter={(v) => asPercent(Number(v))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};
