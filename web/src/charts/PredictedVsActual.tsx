import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { Legend } from "../components/Legend";
import { useChartColors } from "../components/useChartColors";
import type { Prediction } from "../data/useModelResults";

const DOMAIN: [number, number] = [0.1, 100];
const TICKS = [0.1, 1, 10, 100];

const isWithinTwice = (p: Prediction) => p.actual / p.predicted <= 2 && p.actual / p.predicted >= 0.5;

export const PredictedVsActual = ({ predictions }: { predictions: Prediction[] }) => {
  const colors = useChartColors();
  const close = predictions.filter(isWithinTwice);
  const far = predictions.filter((p) => !isWithinTwice(p));
  const share = Math.round((close.length / predictions.length) * 100);

  return (
    <ChartCard
      title={`For ${share}% of studies the model lands within 2× of the real number`}
      subtitle="Each dot is a study. Across: what the model predicted without having seen it. Up: what the study reported. Dots on the line are perfect guesses. Per 1,000, log scales."
      rows={[...predictions].sort((a, b) => b.actual / b.predicted - a.actual / a.predicted)}
      columns={[
        { label: "Study", value: (p) => `${p.author} (${p.year})` },
        { label: "Country", value: (p) => p.country },
        { label: "Predicted", value: (p) => p.predicted, numeric: true },
        { label: "Reported", value: (p) => p.actual, numeric: true },
      ]}
    >
      <Legend
        items={[
          { label: "Within 2×", color: colors.series, shape: "dot" },
          { label: "Off by more than 2×", color: colors.context, shape: "dot" },
        ]}
      />
      <ResponsiveContainer width="100%" height={360}>
        <ScatterChart margin={{ top: 16, right: 16, bottom: 24, left: 0 }}>
          <CartesianGrid stroke={colors.grid} />
          <XAxis
            type="number"
            dataKey="predicted"
            scale="log"
            domain={DOMAIN}
            ticks={TICKS}
            allowDataOverflow
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            label={{ value: "Predicted", position: "insideBottom", offset: -16, fill: colors.textSecondary, fontSize: 12 }}
          />
          <YAxis
            type="number"
            dataKey="actual"
            scale="log"
            domain={DOMAIN}
            ticks={TICKS}
            allowDataOverflow
            width={44}
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            label={{ value: "Reported", angle: -90, position: "insideLeft", offset: 12, fill: colors.textSecondary, fontSize: 12 }}
          />
          <ReferenceLine
            segment={[
              { x: DOMAIN[0], y: DOMAIN[0] },
              { x: DOMAIN[1], y: DOMAIN[1] },
            ]}
            stroke={colors.axis}
            strokeDasharray="4 4"
          />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as Prediction | undefined;
              if (!active || !p) return null;
              return (
                <ChartTooltip
                  title={`${p.author} (${p.year})`}
                  lines={[
                    { label: "Country", value: p.country },
                    { label: "Predicted", value: p.predicted },
                    { label: "Reported", value: p.actual },
                  ]}
                />
              );
            }}
          />
          <Scatter data={far} fill={colors.context} stroke={colors.surface} strokeWidth={1.5} isAnimationActive={false} />
          <Scatter data={close} fill={colors.series} stroke={colors.surface} strokeWidth={1.5} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};
