import { memo } from "react";
import { median } from "../data/aggregate";
import type { Study } from "../data/types";

const CROWD = 1000;
const COLUMNS = 50;
const CELL_WIDTH = 26;
const CELL_HEIGHT = 36;

// Spreads the highlighted children evenly over the crowd (R2 low-discrepancy sequence). The order is fixed, so
// a higher rate only adds children.
const spot = (index: number) => {
  const column = Math.floor((((index + 1) * 0.7548776662) % 1) * COLUMNS);
  const row = Math.floor((((index + 1) * 0.569840291) % 1) * (CROWD / COLUMNS));
  return row * COLUMNS + column;
};

const position = (index: number) => ({
  x: (index % COLUMNS) * CELL_WIDTH + 3,
  y: Math.floor(index / COLUMNS) * CELL_HEIGHT + 4,
});

// How much of each highlighted child is colored: 9.2 per 1,000 is nine whole children and a fifth of the next.
const fillsOf = (perThousand: number) =>
  Array.from({ length: Math.ceil(perThousand) }, (_, index) => Math.min(1, perThousand - index));

const formatCount = (perThousand: number) => String(Number(perThousand.toFixed(perThousand < 1 ? 2 : 1)));

// Drawn around (0, 0), 20 wide and 28 high. A part of a child fills from the feet up.
const HighlightedChild = ({ index, fill }: { index: number; fill: number }) => {
  const { x, y } = position(index);
  return (
    <g transform={`translate(${x + 10} ${y + 14})`}>
      {fill < 1 && <use href="#crowd-child" x={-10} y={-14} className="crowd-highlight is-empty" />}
      <g className="crowd-highlight">
        <g clipPath={fill < 1 ? "url(#crowd-part)" : undefined}>
          <use href="#crowd-child" x={-10} y={-14} />
        </g>
      </g>
    </g>
  );
};

// Never changes, so it is drawn once.
const Everyone = memo(() => (
  <g>
    {Array.from({ length: CROWD }, (_, index) => (
      <use key={index} href="#crowd-child" {...position(index)} className="crowd-child" />
    ))}
  </g>
));

// Always the same 1,000 children: only how many are highlighted changes, so a higher rate looks like more children.
export const Crowd = memo(({ studies }: { studies: Study[] }) => {
  const perThousand = median(studies.map((study) => study.prevalence_per_1000));
  const fills = fillsOf(perThousand ?? 0);
  const part = fills.at(-1) ?? 1;
  const source = studies.length === 1 ? "from a single study" : `median of ${studies.length} studies`;

  return (
    <section className="card crowd">
      <header className="card-header">
        <div>
          <h2>
            {perThousand ? `About 1 in ${Math.round(1000 / perThousand).toLocaleString("en-US")} children` : "No studies"}
          </h2>
          <p className="subtitle">
            {perThousand ? `${formatCount(perThousand)} in this crowd of 1,000, ${source}` : "Nothing was published for this selection."}
          </p>
        </div>
      </header>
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
          <clipPath id="crowd-part">
            <rect x={-12} y={14 - 28 * part} width={24} height={28 * part + 2} />
          </clipPath>
        </defs>
        <Everyone />
        {fills.map((fill, index) => (
          <HighlightedChild key={index} index={spot(index)} fill={fill} />
        ))}
      </svg>
    </section>
  );
});
