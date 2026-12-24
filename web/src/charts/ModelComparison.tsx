import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import type { ModelScore } from "../data/useModelResults";

type Row = ModelScore & { model: string };

const BEST = "Linear, all factors";

export const ModelComparison = ({ models, cv }: { models: Record<string, ModelScore>; cv: string }) => {
  const colors = useChartColors();
  // A baseline that guesses the mean scores at or just below 0, so clamp it to 0 for the bar.
  const rows: Row[] = Object.entries(models).map(([model, score]) => ({ model, ...score, r2: Math.max(0, score.r2) }));
  const boosting = models["Gradient boosting, all factors"];
  const linear = models[BEST];

  return (
    <ChartCard
      title={
        linear.r2 >= boosting.r2
          ? "The simple linear model beats gradient boosting"
          : "Gradient boosting beats the linear model"
      }
      subtitle={`Share of the differences between studies each model explains on studies it did not see (R², ${cv})`}
      rows={Object.entries(models).map(([model, score]) => ({ model, ...score }))}
      columns={[
        { label: "Model", value: (row) => row.model },
        { label: "R² on held-out studies", value: (row) => row.r2.toFixed(2), numeric: true },
        { label: "± across folds", value: (row) => row.r2_sd.toFixed(2), numeric: true },
        { label: "Typically off by", value: (row) => `${row.typical_factor_off}×`, numeric: true },
      ]}
    >
      <ResponsiveContainer width="100%" height={rows.length * 40 + 16}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors.grid} horizontal={false} />
          <XAxis type="number" domain={[0, 1]} hide />
          <YAxis
            type="category"
            dataKey="model"
            width={190}
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: colors.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined;
              if (!active || !row) return null;
              const raw = models[row.model];
              return (
                <ChartTooltip
                  title={row.model}
                  lines={[
                    { label: "R² on held-out studies", value: `${raw.r2.toFixed(2)} ± ${raw.r2_sd.toFixed(2)}` },
                    { label: "Typically off by", value: `${raw.typical_factor_off}×` },
                  ]}
                />
              );
            }}
          />
          {/* Recharts leaves out the label of a bar without a width, so a 0 gets one pixel. */}
          <Bar dataKey="r2" minPointSize={1} barSize={18} radius={[0, 4, 4, 0]}>
            {rows.map((row) => (
              <Cell key={row.model} fill={row.model === BEST ? colors.series : colors.context} />
            ))}
            <LabelList
              dataKey="r2"
              position="right"
              fill={colors.textSecondary}
              fontSize={12}
              formatter={(value) => Number(value).toFixed(2)}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};
