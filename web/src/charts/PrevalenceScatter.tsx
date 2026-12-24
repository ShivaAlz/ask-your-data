import { memo, useMemo, useRef, useState } from "react";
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
import { PaperCard } from "../components/PaperCard";
import { useChartColors } from "../components/useChartColors";
import { paperLink, paperTitle, studiesAtSameSpot } from "../data/papers";
import { isInPeriod, type Period } from "../data/periods";
import type { Study } from "../data/types";
import { useDotKeys } from "./useDotKeys";

// Editions of the DSM (the US diagnostic manual) that changed how autism is defined.
const DSM_EDITIONS = [
  { year: 1980, label: "DSM-III" },
  { year: 1994, label: "DSM-IV" },
  { year: 2013, label: "DSM-5" },
];

const formatSample = (value: number | null) => (value == null ? "not reported" : value.toLocaleString("en-US"));

// Recharts also allows gradients as a fill, this chart only uses plain colors.
type DotProps = { cx?: number; cy?: number; fill?: unknown; fillOpacity?: number | string; stroke?: string };

// The clear circle makes a dot easier to tap. It only grows on touch screens (see .study-dot-hit), since a big one
// would cover the neighbours of a dot.
const Dot = ({ cx, cy, fill, fillOpacity, stroke }: DotProps) => (
  <g className="study-dot">
    <circle cx={cx} cy={cy} r={5.5} fill="transparent" className="study-dot-hit" />
    <circle cx={cx} cy={cy} r={4.5} fill={typeof fill === "string" ? fill : undefined} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={2} className="study-dot-mark" />
  </g>
);

const SelectedRing = ({ cx, cy }: DotProps) => <circle cx={cx} cy={cy} r={8} className="study-dot-ring" />;

const studyOf = (point: unknown) => (point as { payload: Study }).payload;

type PrevalenceScatterProps = {
  focus: Study[];
  context: Study[];
  focusLabel: string;
  period: Period | null;
};

export const PrevalenceScatter = memo(({ focus, context, focusLabel, period }: PrevalenceScatterProps) => {
  const colors = useChartColors();
  const hasContext = context.length > 0;
  const everyStudy = useMemo(() => [...focus, ...context], [focus, context]);
  const [clicked, setClicked] = useState<Study[]>([]);
  const current = useMemo(() => (period ? focus.filter((study) => isInPeriod(study, period)) : focus), [focus, period]);
  const otherYears = period ? focus.filter((study) => !isInPeriod(study, period)) : [];

  const chartRef = useRef<HTMLDivElement>(null);
  const showPaper = (study: Study) => setClicked(studiesAtSameSpot(everyStudy, study));
  const closePaper = () => setClicked([]);
  // The keyboard goes through the highlighted dots, or through all of them when none is highlighted.
  const dotKeys = useDotKeys({ studies: current.length > 0 ? current : everyStudy, onOpen: showPaper, onClose: closePaper });
  const openPaper = (point: unknown) => {
    showPaper(studyOf(point));
    dotKeys.moveTo(studyOf(point));
  };
  const ringed = dotKeys.active ? [dotKeys.active] : clicked.slice(0, 1);

  return (
    <ChartCard
      title="Reported prevalence climbed as the definition of autism widened"
      subtitle="One dot per study, cases per 1,000 people (log scale). Lines mark new DSM editions. Click a dot to see its paper."
      rows={current}
      keepChartWhenEmpty
      columns={[
        { label: "Year", value: (s) => s.year_published, numeric: true },
        { label: "Country", value: (s) => s.country },
        { label: "Authors", value: (s) => s.author },
        { label: "Per 1,000", value: (s) => s.prevalence_per_1000, numeric: true },
        { label: "Sample size", value: (s) => formatSample(s.sample_size), numeric: true },
        {
          label: "Paper",
          value: (s) => {
            const link = paperLink(s);
            return link ? (
              <a href={link} target="_blank" rel="noreferrer">
                {paperTitle(s)}
              </a>
            ) : (
              paperTitle(s)
            );
          },
        },
      ]}
    >
      {/* Always there, so the chart does not jump when a country is picked. */}
      <Legend
        items={[
          { label: focusLabel, color: colors.series, shape: "dot" },
          ...(hasContext ? [{ label: "Other studies", color: colors.context, shape: "dot" as const }] : []),
        ]}
      />
      <div ref={chartRef} className="dot-chart" aria-label="Studies on the chart, by year. Press Enter to see the paper." {...dotKeys.sliderProps}>
        <ResponsiveContainer width="100%" height={320}>
          <ScatterChart accessibilityLayer={false} margin={{ top: 24, right: 16, bottom: 8, left: 0 }}>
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
                label={{ value: edition.label, position: "top", fill: colors.textSecondary, fontSize: 12 }}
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
                    hint="Click for the paper"
                  />
                );
              }}
            />
            {hasContext && (
              <Scatter data={context} zIndex={590} fill={colors.context} stroke={colors.surface} shape={Dot} onClick={openPaper} isAnimationActive={false} />
            )}
            {period && (
              <Scatter data={otherYears} zIndex={600} fill={colors.series} fillOpacity={0.22} shape={Dot} onClick={openPaper} isAnimationActive={false} />
            )}
            <Scatter data={current} zIndex={610} fill={colors.series} stroke={colors.surface} shape={Dot} onClick={openPaper} isAnimationActive={false} />
            <Scatter data={ringed} zIndex={620} shape={SelectedRing} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <PaperCard
        studies={clicked}
        preview={dotKeys.active}
        onClose={() => {
          closePaper();
          // The Close button is gone now, so the keyboard goes back to the chart.
          chartRef.current?.focus({ preventScroll: true });
        }}
      />
    </ChartCard>
  );
});
