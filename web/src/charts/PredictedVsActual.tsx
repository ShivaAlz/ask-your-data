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
import { formatRate } from "../data/format";
import { describeMiss, isWithinTwice, missOf } from "../data/modelScores";
import type { Prediction } from "../data/useModelResults";

// Wide enough for every study: they report 0.08 to 44. Both axes are the same, so the middle line is a perfect guess.
const DOMAIN: [number, number] = [0.05, 60];
const TICKS = [0.1, 1, 10, 50];
// How much of an axis "2×" takes up, on a log scale.
const TWICE_SHARE = Math.log(2) / Math.log(DOMAIN[1] / DOMAIN[0]);

const isClose = (p: Prediction) => isWithinTwice(p.predicted, p.actual);

type LineProps = { x1?: number | string; y1?: number | string; x2?: number | string; y2?: number | string };

// The line of perfect guesses, the band of guesses within 2× around it, and what each side of it means.
// (x1, y1) is the bottom left corner of the plot and (x2, y2) the top right one.
const CloseBand = (line: LineProps) => {
  const [x1, y1, x2, y2] = [line.x1, line.y1, line.x2, line.y2].map(Number);
  const dx = (x2 - x1) * TWICE_SHARE;
  const dy = (y1 - y2) * TWICE_SHARE;
  const band = [[x1, y1], [x1, y1 - dy], [x2 - dx, y2], [x2, y2], [x2, y2 + dy], [x1 + dx, y1]];

  return (
    <g className="close-band">
      <polygon points={band.map((point) => point.join(",")).join(" ")} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <text x={x1 + 10} y={y2 + 18}>
        Study reported more
      </text>
      <text x={x2 - 10} y={y1 - 10} textAnchor="end">
        Study reported less
      </text>
    </g>
  );
};

const MissRing = ({ cx, cy }: { cx?: number; cy?: number }) => <circle cx={cx} cy={cy} r={8} className="study-dot-ring" />;

export const PredictedVsActual = ({ predictions }: { predictions: Prediction[] }) => {
  const colors = useChartColors();
  const close = predictions.filter(isClose);
  const far = predictions.filter((p) => !isClose(p));
  const biggestMiss = predictions.reduce((a, b) => (missOf(b.predicted, b.actual) > missOf(a.predicted, a.actual) ? b : a));

  return (
    <ChartCard
      title="How close does the model get?"
      subtitle={`Each dot is a study the model had not seen. ${close.length} of ${predictions.length} are in the blue band, where the guess is within 2× of the real number. The dashed line is a perfect guess.`}
      rows={[...predictions].sort((a, b) => b.actual / b.predicted - a.actual / a.predicted)}
      columns={[
        { label: "Study", value: (p) => `${p.author} (${p.year})` },
        { label: "Country", value: (p) => p.country },
        { label: "Model's guess", value: (p) => p.predicted, numeric: true },
        { label: "Reported", value: (p) => p.actual, numeric: true },
        { label: "The model was", value: (p) => describeMiss(p.predicted, p.actual) },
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
            label={{ value: "The model's guess, per 1,000", position: "insideBottom", offset: -16, fill: colors.textSecondary, fontSize: 12 }}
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
            label={{ value: "The study's number", angle: -90, position: "insideLeft", offset: 12, style: { textAnchor: "middle" }, fill: colors.textSecondary, fontSize: 12 }}
          />
          <ReferenceLine
            segment={[
              { x: DOMAIN[0], y: DOMAIN[0] },
              { x: DOMAIN[1], y: DOMAIN[1] },
            ]}
            shape={CloseBand}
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
                    { label: "Model's guess", value: formatRate(p.predicted) },
                    { label: "Reported", value: formatRate(p.actual) },
                    { label: "The model was", value: describeMiss(p.predicted, p.actual) },
                  ]}
                />
              );
            }}
          />
          <Scatter data={far} fill={colors.context} stroke={colors.surface} strokeWidth={1.5} isAnimationActive={false} />
          <Scatter data={close} fill={colors.series} stroke={colors.surface} strokeWidth={1.5} isAnimationActive={false} />
          <Scatter data={[biggestMiss]} shape={MissRing} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
      <p className="biggest-miss">
        <strong>The biggest miss, circled:</strong> {biggestMiss.author} ({biggestMiss.year}) counted{" "}
        {biggestMiss.sample_size.toLocaleString("en-US")} people in {biggestMiss.country} and reported{" "}
        {formatRate(biggestMiss.actual)} per 1,000. The model expected {formatRate(biggestMiss.predicted)}.
      </p>
    </ChartCard>
  );
};
