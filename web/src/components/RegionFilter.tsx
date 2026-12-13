import { REGIONS, type Region } from "../data/types";

type RegionFilterProps = {
  highlighted: ReadonlySet<Region>;
  onChange: (next: Set<Region>) => void;
};

// Highlights regions instead of hiding the rest, so the selection is always seen against all studies.
export const RegionFilter = ({ highlighted, onChange }: RegionFilterProps) => {
  const toggle = (region: Region) => {
    const next = new Set(highlighted);
    if (next.has(region)) next.delete(region);
    else next.add(region);
    onChange(next.size === REGIONS.length ? new Set() : next);
  };

  return (
    <div className="filters" role="group" aria-label="Highlight regions">
      <span className="filters-label">Highlight</span>
      <button type="button" className="chip" aria-pressed={highlighted.size === 0} onClick={() => onChange(new Set())}>
        All regions
      </button>
      {REGIONS.map((region) => (
        <button
          key={region}
          type="button"
          className="chip"
          aria-pressed={highlighted.has(region)}
          onClick={() => toggle(region)}
        >
          {region}
        </button>
      ))}
    </div>
  );
};
