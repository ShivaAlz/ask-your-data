import { useCallback, useState } from "react";
import { PERIODS } from "../data/periods";
import { DecadeSlider } from "./DecadeSlider";

const LAST = PERIODS.length - 1;

type PanelControlsProps = {
  // Index into PERIODS, null means all years.
  period: number | null;
  onPeriodChange: (period: number | null) => void;
  countries: string[];
  country: string | null;
  onCountryChange: (country: string | null) => void;
  studyCount: number;
};

// One set of controls for every view in the panel. The country list is also the way to pick a country by
// keyboard, or one that is too small to tap on the map.
export const PanelControls = ({
  period,
  onPeriodChange,
  countries,
  country,
  onCountryChange,
  studyCount,
}: PanelControlsProps) => {
  const [playing, setPlaying] = useState(false);
  // Clearing the selection while it plays sets the period to null, which also stops it.
  const isPlaying = playing && period !== null && period < LAST;
  const periodLabel = period === null ? "All years" : PERIODS[period].label;
  const studies = `${studyCount} ${studyCount === 1 ? "study" : "studies"}`;

  const stopPlaying = useCallback(() => setPlaying(false), []);

  const play = () => {
    onPeriodChange(0);
    setPlaying(true);
  };

  const clear = () => {
    setPlaying(false);
    onPeriodChange(null);
    onCountryChange(null);
  };

  return (
    <div className="panel-controls">
      <button type="button" className="ghost-button play-button" onClick={isPlaying ? stopPlaying : play}>
        {isPlaying ? "Pause" : "Play"}
      </button>
      <DecadeSlider
        period={period}
        isPlaying={isPlaying}
        valueText={`${periodLabel}, ${studies}`}
        onPeriodChange={onPeriodChange}
        onGrab={stopPlaying}
      />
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
      <button type="button" className="ghost-button" onClick={clear} disabled={period === null && country === null}>
        Clear
      </button>
      <p role="status">
        <strong>
          {country ? `${country}, ` : ""}
          {country ? periodLabel.replace(/^All/, "all") : periodLabel}:
        </strong>{" "}
        {studies}
      </p>
    </div>
  );
};
