import {
  CartesianGrid,
  ReferenceArea,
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
import { isInPeriod, type Period } from "../data/periods";
import type { Study } from "../data/types";

// Editions of the DSM (the US diagnostic manual) that changed how autism is defined.
const DSM_EDITIONS = [
  { year: 1980, label: "DSM-III" },
  { year: 1994, label: "DSM-IV" },
  { year: 2013, label: "DSM-5" },
];

const formatSample = (value: number | null) => (value == null ? "not reported" : value.toLocaleString("en-US"));

type PrevalenceScatterProps = {
  focus: Study[];
  context: Study[];
  focusLabel: string;
  period: Period | null;
  onClearPeriod: () => void;
};

export const PrevalenceScatter = ({ focus, context, focusLabel, period, onClearPeriod }: PrevalenceScatterProps) => {
  const colors = useChartColors();
  const hasContext = context.length > 0;
  const current = period ? focus.filter((study) => isInPeriod(study, period)) : focus;
  const otherYears = period ? focus.filter((study) => !isInPeriod(study, period)) : [];

  return (
    <ChartCard
      title="Reported prevalence climbed as the definition of autism widened"
      subtitle="One dot per study, ASD cases per 1,000 people (log scale). Lines mark new DSM editions; studies publish a few years after."
      rows={focus}
      columns={[
        { label: "Year", value: (s) => s.year_published, numeric: true },
        { label: "Country", value: (s) => s.country },
        { label: "Authors", value: (s) => s.author },
        { label: "Per 1,000", value: (s) => s.prevalence_per_1000, numeric: true },
        { label: "Sample size", value: (s) => formatSample(s.sample_size), numeric: true },
      ]}
    >
      {hasContext && (
        <Legend
          items={[
            { label: focusLabel, color: colors.series, shape: "dot" },
            { label: "Other studies", color: colors.context, shape: "dot" },
          ]}
        />
      )}
      {period && (
        <p className="period-note">
          Showing {period.label} from the timeline above.
          <button type="button" className="ghost-button" onClick={onClearPeriod}>
            Show all years
          </button>
        </p>
      )}
      <ResponsiveContainer width="100%" height={400}>
        <ScatterChart margin={{ top: 24, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={colors.grid} vertical={false} />
          <XAxis
            type="number"
            dataKey="year_published"
            domain={[1960, 2025]}
            ticks={[1960, 1970, 1980, 1990, 2000, 2010, 2020]}
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="prevalence_per_1000"
            scale="log"
            domain={[0.05, 100]}
            ticks={[0.1, 1, 10, 100]}
            allowDataOverflow
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          {period && (
            <ReferenceArea
              x1={period.from - 0.5}
              x2={Math.min(period.to + 0.5, 2025)}
              fill={colors.series}
              fillOpacity={0.08}
              ifOverflow="hidden"
            />
          )}
          {DSM_EDITIONS.map((edition) => (
            <ReferenceLine
              key={edition.label}
              x={edition.year}
              stroke={colors.axis}
              label={{ value: edition.label, position: "top", fill: colors.textSecondary, fontSize: 11 }}
            />
          ))}
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const study = payload?.[0]?.payload as Study | undefined;
              if (!active || !study) return null;
              return (
                <ChartTooltip
                  title={`${study.author} (${study.year_published})`}
                  lines={[
                    { label: "Country", value: study.country },
                    { label: "Per 1,000", value: study.prevalence_per_1000 },
                    { label: "Sample size", value: formatSample(study.sample_size) },
                  ]}
                />
              );
            }}
          />
          {hasContext && (
            <Scatter data={context} zIndex={590} fill={colors.context} stroke={colors.surface} strokeWidth={2} isAnimationActive={false} />
          )}
          {period && (
            <Scatter data={otherYears} zIndex={600} fill={colors.series} fillOpacity={0.22} isAnimationActive={false} />
          )}
          <Scatter data={current} zIndex={610} fill={colors.series} stroke={colors.surface} strokeWidth={2} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};
