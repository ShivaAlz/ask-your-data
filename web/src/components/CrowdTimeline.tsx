import { useEffect, useState } from "react";
import { PERIODS, summarizePeriod } from "../data/periods";
import type { Study } from "../data/types";

const CROWD = 1000;
const COLUMNS = 50;
const CELL_WIDTH = 26;
const CELL_HEIGHT = 36;
const PLAY_STEP_MS = 1100;
const LAST = PERIODS.length - 1;

// Spreads the highlighted children evenly over the crowd (R2 low-discrepancy sequence). The order is fixed, so
// moving on in time only adds children.
const spot = (index: number) => {
  const column = Math.floor((((index + 1) * 0.7548776662) % 1) * COLUMNS);
  const row = Math.floor((((index + 1) * 0.569840291) % 1) * (CROWD / COLUMNS));
  return row * COLUMNS + column;
};

const position = (index: number) => ({
  x: (index % COLUMNS) * CELL_WIDTH + 3,
  y: Math.floor(index / COLUMNS) * CELL_HEIGHT + 4,
});

// 0.95 per 1,000 is one child here, 0.53 is not.
const childrenInCrowd = (perThousand: number) => (perThousand < 0.75 ? 0 : Math.round(perThousand));

type CrowdTimelineProps = {
  studies: Study[];
  period: number | null;
  onPeriodChange: (period: number | null) => void;
};

// Always the same 1,000 children: only how many are highlighted changes, so a higher rate looks like more children.
export const CrowdTimeline = ({ studies, period, onPeriodChange }: CrowdTimelineProps) => {
  const [playing, setPlaying] = useState(false);
  const step = period ?? LAST;
  // Clearing the selection while it plays sets the period to null, which also stops it.
  const isPlaying = playing && period !== null && step < LAST;
  const { label } = PERIODS[step];
  const { count, perThousand } = summarizePeriod(studies, PERIODS[step]);
  const highlighted = Array.from({ length: childrenInCrowd(perThousand ?? 0) }, (_, index) => spot(index));

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      onPeriodChange(step + 1);
      if (step + 1 === LAST) setPlaying(false);
    }, PLAY_STEP_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, step, onPeriodChange]);

  const play = () => {
    onPeriodChange(0);
    setPlaying(true);
  };

  const oneIn = perThousand ? `About 1 in ${Math.round(1000 / perThousand).toLocaleString("en-US")} children` : "No studies";
  const studyCount = `${count} ${count === 1 ? "study" : "studies"}`;

  return (
    <figure className="crowd">
      <svg viewBox={`0 0 ${COLUMNS * CELL_WIDTH} ${(CROWD / COLUMNS) * CELL_HEIGHT}`} aria-hidden="true">
        <defs>
          <g id="crowd-child">
            <circle cx="10" cy="5" r="4.5" />
            <rect x="5.5" y="10" width="9" height="10" rx="3" />
            <rect x="1.5" y="10.5" width="3" height="8" rx="1.5" />
            <rect x="15.5" y="10.5" width="3" height="8" rx="1.5" />
            <rect x="6.5" y="17" width="3" height="10.5" rx="1.5" />
            <rect x="10.5" y="17" width="3" height="10.5" rx="1.5" />
          </g>
        </defs>
        {Array.from({ length: CROWD }, (_, index) => (
          <use key={index} href="#crowd-child" {...position(index)} className="crowd-child" />
        ))}
        {highlighted.map((index) => {
          const { x, y } = position(index);
          return (
            <g key={index} transform={`translate(${x + 10} ${y + 14})`}>
              <use href="#crowd-child" x={-10} y={-14} className="crowd-highlight" />
            </g>
          );
        })}
      </svg>
      <figcaption>
        <strong>{oneIn}</strong>
        <span>
          {perThousand === null
            ? `${label}: none published for the highlighted regions`
            : highlighted.length === 0
              ? `${label}: fewer than one in this crowd of 1,000`
              : `${label}: ${highlighted.length} in this crowd of 1,000`}
          {count > 0 && ` · median of ${studyCount}`}
        </span>
      </figcaption>
      <div className="crowd-controls">
        <button type="button" className="ghost-button" onClick={isPlaying ? () => setPlaying(false) : play}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <div className="crowd-slider">
          <input
            type="range"
            min={0}
            max={LAST}
            value={step}
            aria-label="Decade the studies were published"
            aria-valuetext={`${label}: ${oneIn}, ${studyCount}`}
            onChange={(event) => {
              setPlaying(false);
              onPeriodChange(Number(event.target.value));
            }}
          />
          <div className="crowd-ticks" aria-hidden="true">
            {PERIODS.map((item, index) => (
              <span key={item.label} className={index === step ? "is-current" : undefined}>
                {item.short}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
};
