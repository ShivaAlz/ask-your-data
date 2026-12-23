import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { memo, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import type { MapCountry } from "../data/aggregate";
import type { Period } from "../data/periods";

type CountryFeature = Feature<Geometry, { name: string }>;

const WIDTH = 960;
const HEIGHT = 470;

// Bins for "number of studies": 1, 2–4, 5–9, 10–19, 20+. Most countries have one or two studies,
// so even steps would paint almost the whole map the same color.
const BINS = [
  { min: 1, label: "1" },
  { min: 2, label: "2–4" },
  { min: 5, label: "5–9" },
  { min: 10, label: "10–19" },
  { min: 20, label: "20+" },
];

const binIndex = (studies: number) => BINS.findLastIndex((bin) => studies >= bin.min);

const countries = feature(
  world as unknown as Topology,
  (world as unknown as Topology).objects.countries as GeometryCollection<{ name: string }>,
) as FeatureCollection<Geometry, { name: string }>;

const shapes = countries.features.filter((shape) => shape.properties.name !== "Antarctica") as CountryFeature[];
const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: "FeatureCollection", features: shapes });
const pathOf = geoPath(projection);
const paths = shapes.map((shape) => ({ name: shape.properties.name, d: pathOf(shape) ?? "" }));

type WorldMapProps = {
  countries: MapCountry[];
  showHighlight: boolean;
  title: string;
  period: Period | null;
  selected: string | null;
  onSelect: (country: string | null) => void;
};

type Hover = { country: MapCountry; x: number; y: number };

export const WorldMap = memo(({ countries: data, showHighlight, title, period, selected, onSelect }: WorldMapProps) => {
  const colors = useChartColors();
  const [hover, setHover] = useState<Hover | null>(null);
  const byName = useMemo(() => new Map(data.map((country) => [country.name, country])), [data]);

  const studied = data.filter((country) => country.studies > 0);
  const firstTime = studied.filter((country) => !country.studiedEarlier).length;
  const selectedPath = paths.find(({ name }) => name === selected);

  const fillOf = (name: string) => {
    const country = byName.get(name);
    if (!country || (country.studies === 0 && !country.studiedEarlier)) return colors.mapEmpty;
    if (showHighlight && !country.highlighted) return colors.context;
    if (country.studies === 0) return "var(--map-earlier)";
    return colors.sequential[binIndex(country.studies)];
  };

  return (
    <ChartCard
      title={title}
      subtitle={
        period
          ? `${period.label}: studies in ${studied.length} ${studied.length === 1 ? "country" : "countries"}, ${firstTime} for the first time.`
          : "Number of studies per country, not how common autism is there."
      }
      rows={studied}
      keepChartWhenEmpty
      columns={[
        { label: "Country", value: (c) => c.name },
        { label: "Studies", value: (c) => c.studies, numeric: true },
        { label: "Median per 1,000", value: (c) => Number(c.medianPrevalence.toFixed(2)), numeric: true },
      ]}
    >
      <div className="map-wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="World map of studies per country. Use the country list above to pick one.">
          {paths.map(({ name, d }) => {
            const country = byName.get(name);
            return (
              <path
                key={name}
                d={d}
                fill={fillOf(name)}
                stroke={colors.surface}
                strokeWidth={0.75}
                className={country ? "map-country has-data" : "map-country"}
                opacity={selected && name !== selected ? 0.45 : 1}
                onClick={country && (() => onSelect(name === selected ? null : name))}
                onMouseMove={(event) => {
                  if (!country) return setHover(null);
                  const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
                  setHover({ country, x: event.clientX - box.left, y: event.clientY - box.top });
                }}
              />
            );
          })}
          {selectedPath && <path d={selectedPath.d} className="map-selected" />}
        </svg>
        {hover && (
          <div className="map-tooltip" style={{ left: hover.x, top: hover.y }}>
            <ChartTooltip
              title={hover.country.name}
              lines={[
                { label: "Studies", value: hover.country.studies },
                ...(hover.country.studies > 0
                  ? [{ label: "Median per 1,000", value: Number(hover.country.medianPrevalence.toFixed(2)) }]
                  : []),
              ]}
            />
          </div>
        )}
      </div>
      <div className="legend map-legend">
        <span className="legend-title">Studies</span>
        {BINS.map((bin, index) => (
          <span key={bin.label} className="legend-item">
            <span className="legend-key legend-square" style={{ background: colors.sequential[index] }} />
            {bin.label}
          </span>
        ))}
        {period && (
          <span className="legend-item">
            <span className="legend-key legend-square" style={{ background: "var(--map-earlier)" }} />
            only before
          </span>
        )}
        {showHighlight && (
          <span className="legend-item">
            <span className="legend-key legend-square" style={{ background: colors.context }} />
            not highlighted
          </span>
        )}
      </div>
      <p className="map-note">
        England, Scotland and Wales count as the UK. Bahrain and the Caribbean are too small to show.
      </p>
    </ChartCard>
  );
});
