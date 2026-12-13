import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import type { MapCountry } from "../data/aggregate";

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
};

type Hover = { country: MapCountry; x: number; y: number };

export const WorldMap = ({ countries: data, showHighlight, title }: WorldMapProps) => {
  const colors = useChartColors();
  const [hover, setHover] = useState<Hover | null>(null);
  const byName = useMemo(() => new Map(data.map((country) => [country.name, country])), [data]);

  const fillOf = (name: string) => {
    const country = byName.get(name);
    if (!country) return colors.mapEmpty;
    if (showHighlight && !country.highlighted) return colors.context;
    return colors.sequential[binIndex(country.studies)];
  };

  return (
    <ChartCard
      title={title}
      subtitle="Number of published prevalence studies per country. England, Scotland and Wales count as the UK; one Caribbean and one Bahrain study are too small to show."
      rows={data}
      columns={[
        { label: "Country", value: (c) => c.name },
        { label: "Studies", value: (c) => c.studies, numeric: true },
        { label: "Median per 1,000", value: (c) => Number(c.medianPrevalence.toFixed(2)), numeric: true },
      ]}
    >
      <div className="map-wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="World map of studies per country">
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
                onMouseMove={(event) => {
                  if (!country) return setHover(null);
                  const box = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
                  setHover({ country, x: event.clientX - box.left, y: event.clientY - box.top });
                }}
              />
            );
          })}
        </svg>
        {hover && (
          <div className="map-tooltip" style={{ left: hover.x, top: hover.y }}>
            <ChartTooltip
              title={hover.country.name}
              lines={[
                { label: "Studies", value: hover.country.studies },
                { label: "Median per 1,000", value: Number(hover.country.medianPrevalence.toFixed(2)) },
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
        {showHighlight && (
          <span className="legend-item">
            <span className="legend-key legend-square" style={{ background: colors.context }} />
            not highlighted
          </span>
        )}
      </div>
    </ChartCard>
  );
};
