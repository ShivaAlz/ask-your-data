import { useState } from "react";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import type { Effect } from "../data/useModelResults";

// A forest plot: one row per effect, dot = estimate, line = 95% interval,
// on a log scale so that 0.5× and 2× sit at the same distance from 1×.

const MIN = 0.1;
const MAX = 3;
const TICKS = [0.1, 0.25, 0.5, 1, 2, 3];
const ROW_HEIGHT = 26;
const GROUP_GAP = 22;

const position = (value: number) => {
  const clamped = Math.min(MAX, Math.max(MIN, value));
  return ((Math.log(clamped) - Math.log(MIN)) / (Math.log(MAX) - Math.log(MIN))) * 100;
};

const formatTimes = (value: number) => `${value}×`;

type Layout = { effect: Effect; top: number } | { heading: string; reference: string; top: number };

const layoutRows = (effects: Effect[]) => {
  const rows: Layout[] = [];
  let top = 0;
  let lastFactor = "";
  for (const effect of effects) {
    if (effect.factor !== lastFactor) {
      if (lastFactor) top += GROUP_GAP - ROW_HEIGHT / 2;
      rows.push({ heading: effect.factor, reference: effect.reference, top });
      top += ROW_HEIGHT;
      lastFactor = effect.factor;
    }
    rows.push({ effect, top });
    top += ROW_HEIGHT;
  }
  return { rows, height: top };
};

const ORDER = ["Publication year", "Sample size", "Region", "Diagnostic criterion", "How cases were found"];

export const EffectsForest = ({ effects }: { effects: Effect[] }) => {
  const colors = useChartColors();
  const [hovered, setHovered] = useState<Effect | null>(null);
  const sorted = [...effects].sort(
    (a, b) => ORDER.indexOf(a.factor) - ORDER.indexOf(b.factor) || b.times - a.times,
  );
  const { rows, height } = layoutRows(sorted);

  return (
    <ChartCard
      title="Year, study size and region have clear effects; the rest overlap 1×"
      subtitle="How much higher (or lower) a study's reported prevalence is, with everything else in the model held fixed. Dot = estimate, line = 95% interval, log scale."
      rows={sorted}
      columns={[
        { label: "Factor", value: (e) => e.factor },
        { label: "Compared", value: (e) => `${e.level} vs ${e.reference}` },
        { label: "Times", value: (e) => formatTimes(e.times), numeric: true },
        { label: "95% interval", value: (e) => `${e.low}–${e.high}`, numeric: true },
        { label: "Studies", value: (e) => e.studies, numeric: true },
      ]}
    >
      <div className="forest" style={{ height: height + 28 }}>
        <div className="forest-plot">
          {TICKS.map((tick) => (
            <div
              key={tick}
              className={tick === 1 ? "forest-gridline forest-one" : "forest-gridline"}
              style={{ left: `${position(tick)}%`, background: tick === 1 ? colors.axis : colors.grid }}
            >
              <span className={tick === 0.25 || tick === 3 ? "forest-tick forest-tick-minor" : "forest-tick"} style={{ top: height + 6 }}>
                {formatTimes(tick)}
              </span>
            </div>
          ))}
        </div>
        {rows.map((row) =>
          "heading" in row ? (
            <div key={`h-${row.heading}`} className="forest-heading" style={{ top: row.top }}>
              {row.heading}
              {row.heading !== "Publication year" && row.heading !== "Sample size" && (
                <span className="forest-reference"> vs {row.reference}</span>
              )}
            </div>
          ) : (
            <div
              key={`${row.effect.factor}-${row.effect.level}`}
              className="forest-row"
              style={{ top: row.top, height: ROW_HEIGHT }}
              onMouseEnter={() => setHovered(row.effect)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="forest-label">
                {row.effect.level}
                {row.effect.factor !== "Publication year" && row.effect.factor !== "Sample size" && (
                  <span className="forest-n"> ({row.effect.studies})</span>
                )}
              </span>
              <div className="forest-track">
                <span
                  className="forest-interval"
                  style={{
                    left: `${position(row.effect.low)}%`,
                    width: `${position(row.effect.high) - position(row.effect.low)}%`,
                    background: row.effect.low > 1 || row.effect.high < 1 ? colors.series : colors.textSecondary,
                  }}
                />
                <span
                  className="forest-dot"
                  style={{
                    left: `${position(row.effect.times)}%`,
                    background: row.effect.low > 1 || row.effect.high < 1 ? colors.series : colors.textSecondary,
                    borderColor: colors.surface,
                  }}
                />
                {hovered === row.effect && (
                  <div className="forest-tooltip" style={{ left: `${position(row.effect.times)}%` }}>
                    <ChartTooltip
                      title={`${row.effect.level} vs ${row.effect.reference}`}
                      lines={[
                        { label: "Reported prevalence", value: formatTimes(row.effect.times) },
                        { label: "95% interval", value: `${row.effect.low}–${row.effect.high}` },
                        { label: "Studies", value: row.effect.studies },
                      ]}
                    />
                  </div>
                )}
              </div>
              <span className="forest-value">{formatTimes(row.effect.times)}</span>
            </div>
          ),
        )}
      </div>
    </ChartCard>
  );
};
