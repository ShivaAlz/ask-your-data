import { useState } from "react";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import type { Effect } from "../data/useModelResults";

// Bars start at "same" and go left for less, right for more. The scale is a log scale,
// so half as much and twice as much are the same distance from the middle.
const MIN = 0.11;
const MAX = 2.7;
const TICKS = [
  { value: 0.25, label: "¼" },
  { value: 0.5, label: "½" },
  { value: 1, label: "same" },
  { value: 2, label: "2×" },
];
const YEARS = 10;

type Row = Effect & { label: string; comparedWith: string };

const position = (value: number) => {
  const clamped = Math.min(MAX, Math.max(MIN, value));
  return (Math.log(clamped / MIN) / Math.log(MAX / MIN)) * 100;
};

const formatEffect = (times: number) => {
  if (times >= 2) return `${times.toFixed(1)}× as much`;
  const percent = Math.round(Math.abs(times - 1) * 100);
  return `${percent}% ${times < 1 ? "less" : "more"}`;
};

const formatTimes = (times: number) => `${times.toFixed(2)}×`;

// When the whole interval is on one side of "same", the direction of the effect is clear.
const isClear = ({ low, high }: Effect) => low > 1 || high < 1;

const toRow = (effect: Effect): Row => {
  // One year is a small step, ten years is one people can picture.
  if (effect.factor === "Publication year") {
    const { times, low, high } = effect;
    return {
      ...effect,
      times: times ** YEARS,
      low: low ** YEARS,
      high: high ** YEARS,
      label: `Published ${YEARS} years later`,
      comparedWith: "the same study earlier",
    };
  }
  if (effect.factor === "Sample size") {
    return { ...effect, label: "10 times more people", comparedWith: "the same study, smaller" };
  }
  if (effect.factor === "How cases were found") {
    return {
      ...effect,
      label: `Cases found by ${effect.level.toLowerCase()}`,
      comparedWith: `${effect.reference.toLowerCase()}, ${effect.studies} studies`,
    };
  }
  return { ...effect, label: effect.level, comparedWith: `${effect.reference}, ${effect.studies} studies` };
};

const EffectRow = ({ row }: { row: Row }) => {
  const [isHovered, setIsHovered] = useState(false);
  const from = Math.min(position(1), position(row.times));
  const to = Math.max(position(1), position(row.times));

  return (
    <li
      className={isClear(row) ? "effect-row" : "effect-row is-unclear"}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="effect-label">
        {row.label}
        <span>vs {row.comparedWith}</span>
      </div>
      <div className="effect-track">
        <span className={row.times < 1 ? "effect-bar is-less" : "effect-bar"} style={{ left: `${from}%`, width: `${to - from}%` }} />
        <span className="effect-interval" style={{ left: `${position(row.low)}%`, width: `${position(row.high) - position(row.low)}%` }} />
        {isHovered && (
          <div className="effect-tooltip" style={{ left: `${position(row.times)}%` }}>
            <ChartTooltip
              title={row.label}
              lines={[
                { label: "Reports", value: formatTimes(row.times) },
                { label: "95% interval", value: `${formatTimes(row.low)} to ${formatTimes(row.high)}` },
                { label: "Studies", value: row.studies },
              ]}
            />
          </div>
        )}
      </div>
      <span className="effect-value">{formatEffect(row.times)}</span>
    </li>
  );
};

export const EffectBars = ({ effects }: { effects: Effect[] }) => {
  const [showUnclear, setShowUnclear] = useState(false);
  const rows = effects.map(toRow).sort((a, b) => a.times - b.times);
  const clear = rows.filter(isClear);
  const unclear = rows.filter((row) => !isClear(row));

  return (
    <ChartCard
      title="What pushes a study's number up or down?"
      subtitle="Each bar changes one thing about a study and keeps the rest the same. The thin line shows how sure the model is: the longer, the less sure."
      rows={rows}
      columns={[
        { label: "Change", value: (row) => row.label },
        { label: "Compared with", value: (row) => row.comparedWith },
        { label: "Times", value: (row) => formatTimes(row.times), numeric: true },
        { label: "95% interval", value: (row) => `${row.low.toFixed(2)}–${row.high.toFixed(2)}`, numeric: true },
        { label: "Studies", value: (row) => row.studies, numeric: true },
      ]}
    >
      <div className="effects">
        <div className="effect-row effect-head" aria-hidden="true">
          <span />
          <div className="effect-track">
            <span style={{ right: `${100 - position(1)}%` }}>← reports less</span>
            <span style={{ left: `${position(1)}%` }}>reports more →</span>
          </div>
        </div>
        <div className="effect-body">
          <div className="effect-row effect-grid" aria-hidden="true">
            <div className="effect-track">
              {TICKS.map(({ value, label }) => (
                <span key={label} className={value === 1 ? "is-same" : undefined} style={{ left: `${position(value)}%` }}>
                  <em>{label}</em>
                </span>
              ))}
            </div>
          </div>
          <ul>
            {clear.map((row) => (
              <EffectRow key={row.level} row={row} />
            ))}
          </ul>
          {showUnclear && (
            <>
              <p className="effect-note">These may make no difference: their thin line crosses the middle.</p>
              <ul>
                {unclear.map((row) => (
                  <EffectRow key={row.level} row={row} />
                ))}
              </ul>
            </>
          )}
        </div>
        <button type="button" className="ghost-button" aria-expanded={showUnclear} onClick={() => setShowUnclear((value) => !value)}>
          {showUnclear ? "Hide the unclear ones" : `Show ${unclear.length} unclear ones`}
        </button>
      </div>
    </ChartCard>
  );
};
