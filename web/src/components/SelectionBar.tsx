import { median } from "../data/aggregate";
import type { Period } from "../data/periods";
import type { Study } from "../data/types";

type SelectionBarProps = {
  countries: string[];
  country: string | null;
  period: Period | null;
  // The studies left after the country and the decade are applied.
  selected: Study[];
  onCountryChange: (country: string | null) => void;
  onClear: () => void;
};

const summarize = (studies: Study[]) => {
  const perThousand = median(studies.map((study) => study.prevalence_per_1000));
  if (!perThousand) return "no studies";
  const oneIn = Math.round(1000 / perThousand).toLocaleString("en-US");
  return studies.length === 1 ? `1 study, 1 in ${oneIn} children` : `${studies.length} studies, median 1 in ${oneIn} children`;
};

// Says what the map and the scatter are showing. The list is also the way to pick a country by keyboard,
// or one that is too small to tap on the map.
export const SelectionBar = ({ countries, country, period, selected, onCountryChange, onClear }: SelectionBarProps) => {
  const isActive = country !== null || period !== null;
  const scope = [country, period?.label].filter(Boolean).join(", ");

  return (
    <div className="selection-bar">
      <select
        aria-label="Country"
        value={country ?? ""}
        onChange={(event) => onCountryChange(event.target.value || null)}
      >
        <option value="">All countries</option>
        {countries.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <p role="status">
        {isActive ? (
          <>
            <strong>{scope}:</strong> {summarize(selected)}
          </>
        ) : (
          "Pick a country here or on the map, or move the timeline above."
        )}
      </p>
      {isActive && (
        <button type="button" className="ghost-button" onClick={onClear}>
          Clear
        </button>
      )}
    </div>
  );
};
