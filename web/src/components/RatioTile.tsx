import { ChildFigure } from "./ChildFigure";
import { useChartColors } from "./useChartColors";

type RatioTileProps = { ratio: number | undefined };

// Male:female ratio as figures: N boys next to 1 girl, who wears a skirt so the two differ at a glance.
export const RatioTile = ({ ratio }: RatioTileProps) => {
  const colors = useChartColors();
  const boys = ratio == null ? 0 : Math.max(1, Math.round(ratio));

  return (
    <div className="stat-tile ratio-tile">
      <div className="stat-label">Boys per girl, latest decade</div>
      {ratio == null ? (
        <div className="stat-value">–</div>
      ) : (
        <div className="ratio-figures" role="img" aria-label={`About ${ratio.toFixed(1)} boys for every girl`}>
          <div className="ratio-group">
            <div className="ratio-icons">
              {Array.from({ length: boys }, (_, index) => (
                <ChildFigure key={index} size={20} color={colors.series} />
              ))}
            </div>
            <span>{ratio.toFixed(1)} boys</span>
          </div>
          <span className="ratio-colon">:</span>
          <div className="ratio-group">
            <div className="ratio-icons">
              <ChildFigure size={20} color={colors.series} skirt />
            </div>
            <span>1 girl</span>
          </div>
        </div>
      )}
      <div className="stat-note">in studies that report it</div>
    </div>
  );
};
