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

type Bounds = [[number, number], [number, number]];

// Only the largest piece of each country: French Guiana would otherwise stretch Europe across the Atlantic.
const mainlandBounds = (shape: CountryFeature): Bounds => {
  const { geometry } = shape;
  if (geometry.type !== "MultiPolygon") return pathOf.bounds(shape);
  const pieces = geometry.coordinates.map((coordinates) => ({ type: "Polygon" as const, coordinates }));
  return pathOf.bounds(pieces.reduce((a, b) => (pathOf.area(b) > pathOf.area(a) ? b : a)));
};
const boundsByName = new Map(shapes.map((shape) => [shape.properties.name, mainlandBounds(shape)]));

const WORLD_VIEW = "translate(0px, 0px) scale(1)";
const MAX_ZOOM = 6;
// Share of the map the countries may fill, so their neighbours stay visible.
const FILL = 0.86;

const zoomTo = (names: string[]) => {
  const bounds = names.map((name) => boundsByName.get(name)).filter((b): b is Bounds => b !== undefined);
  if (bounds.length === 0) return WORLD_VIEW;
  const left = Math.min(...bounds.map(([[x]]) => x));
  const top = Math.min(...bounds.map(([[, y]]) => y));
  const right = Math.max(...bounds.map(([, [x]]) => x));
  const bottom = Math.max(...bounds.map(([, [, y]]) => y));
  const scale = Math.min(MAX_ZOOM, (FILL * WIDTH) / (right - left), (FILL * HEIGHT) / (bottom - top));
  if (scale <= 1) return WORLD_VIEW;
  // Centered, but never past the edge of the world.
  const offset = (center: number, size: number) => Math.min(0, Math.max(size - size * scale, size / 2 - center * scale));
  return `translate(${offset((left + right) / 2, WIDTH)}px, ${offset((top + bottom) / 2, HEIGHT)}px) scale(${scale})`;
};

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
  const view = showHighlight ? zoomTo(data.filter((item) => item.highlighted).map((item) => item.name)) : WORLD_VIEW;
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
          <g className="map-view" style={{ transform: view }}>
          {paths.map(({ name, d }) => {
            const country = byName.get(name);
            return (
              <path
                key={name}
                d={d}
                fill={fillOf(name)}
                stroke={colors.surface}
                strokeWidth={0.5}
                vectorEffect="non-scaling-stroke"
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
          {selectedPath && <path d={selectedPath.d} vectorEffect="non-scaling-stroke" className="map-selected" />}
          </g>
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
