import { ChildFigure } from "./ChildFigure";
import { useChartColors } from "./useChartColors";

type OneInNProps = {
  perThousand: number;
  caption: string;
};

const MAX_FIGURES = 600;

// "1 in N" as a grid of N children with one highlighted, so the rate reads as people, not a decimal.
export const OneInN = ({ perThousand, caption }: OneInNProps) => {
  const colors = useChartColors();
  const oneIn = Math.round(1000 / perThousand);
  const count = Math.min(oneIn, MAX_FIGURES);
  const size = count <= 120 ? 13 : count <= 300 ? 9 : 7;
  // Put the highlighted child somewhere in the middle of the grid rather than first.
  const highlighted = Math.floor(count * 0.62);

  return (
    <figure className="one-in-n" aria-label={`About 1 in ${oneIn} children`}>
      <div className="one-in-n-grid" style={{ gap: size <= 9 ? 2 : 4 }}>
        {Array.from({ length: count }, (_, index) => (
          <ChildFigure
            key={index}
            size={size}
            color={index === highlighted ? "var(--child)" : colors.context}
            className={index === highlighted ? "one-in-n-highlight" : undefined}
          />
        ))}
      </div>
      <figcaption>
        <strong>About 1 in {oneIn.toLocaleString("en-US")}</strong> {caption}
      </figcaption>
    </figure>
  );
};
