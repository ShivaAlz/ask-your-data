import { useMemo, useState } from "react";
import { CountryBars } from "../charts/CountryBars";
import { DecadeLine } from "../charts/DecadeLine";
import { PrevalenceScatter } from "../charts/PrevalenceScatter";
import { SampleSizeBars } from "../charts/SampleSizeBars";
import { WorldMap } from "../charts/WorldMap";
import { Hero } from "../components/Hero";
import { RatioTile } from "../components/RatioTile";
import { RegionFilter } from "../components/RegionFilter";
import { StatTile } from "../components/StatTile";
import {
  compare,
  filterStudies,
  prevalenceByDecade,
  prevalenceBySampleSize,
  sexRatioByDecade,
  studiesByMapCountry,
  topCountries,
} from "../data/aggregate";
import { REGIONS, type DashboardData, type Region } from "../data/types";
import { useDashboardData } from "../data/useDashboardData";

const ALL_REGIONS: ReadonlySet<Region> = new Set(REGIONS);

const describeRegions = (highlighted: ReadonlySet<Region>) => {
  if (highlighted.size === 0) return "All regions";
  const names = REGIONS.filter((region) => highlighted.has(region));
  return names.length <= 2 ? names.join(" and ") : `${names.length} regions`;
};

const mapTitle = (data: DashboardData) => {
  const total = data.studies.length;
  const northAmericaAndEurope = data.studies.filter((s) => s.region === "North America" || s.region === "Europe").length;
  return `${Math.round((northAmericaAndEurope / total) * 100)}% of the studies come from North America and Europe`;
};

const Dashboard = ({ data }: { data: DashboardData }) => {
  const [highlighted, setHighlighted] = useState<Set<Region>>(() => new Set());
  const isHighlighting = highlighted.size > 0;
  const focusRegions = isHighlighting ? highlighted : ALL_REGIONS;
  const focusLabel = describeRegions(highlighted);

  const view = useMemo(() => {
    const focus = filterStudies(data.studies, focusRegions);
    const context = isHighlighting ? data.studies.filter((s) => !focusRegions.has(s.region)) : [];
    const years = focus.map((s) => s.year_published);
    return {
      focus,
      context,
      countryCount: new Set(focus.map((s) => s.country)).size,
      yearSpan: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "–",
      decades: compare(
        prevalenceByDecade(data.byDecade, focusRegions),
        prevalenceByDecade(data.byDecade, ALL_REGIONS),
        (p) => p.decade,
        (p) => p.avgPrevalence,
      ),
      sexRatio: compare(
        sexRatioByDecade(data.sexRatio, focusRegions),
        sexRatioByDecade(data.sexRatio, ALL_REGIONS),
        (p) => p.decade,
        (p) => p.avgRatio,
      ),
      sampleSize: compare(
        prevalenceBySampleSize(data.bySampleSize, focusRegions),
        prevalenceBySampleSize(data.bySampleSize, ALL_REGIONS),
        (p) => p.band,
        (p) => p.avgPrevalence,
      ),
      countries: topCountries(data.byCountry, focusRegions, 12),
      map: studiesByMapCountry(data.studies, focusRegions),
    };
  }, [data, focusRegions, isHighlighting]);

  const ratioValues = view.sexRatio.map((row) => (isHighlighting ? row.focus : row.all)).filter((v): v is number => v != null);
  const recentRatio = ratioValues.at(-1);
  const decadeValues = view.decades.map((row) => (isHighlighting ? row.focus : row.all)).filter((v): v is number => v != null);

  return (
    <>
      <Hero studies={view.focus} scopeLabel={focusLabel} />
      <RegionFilter highlighted={highlighted} onChange={setHighlighted} />

      <div className="stat-row">
        <StatTile
          label="Studies"
          value={String(view.focus.length)}
          note={isHighlighting ? `of ${data.studies.length}` : undefined}
        />
        <StatTile label="Countries" value={String(view.countryCount)} />
        <StatTile label="Published" value={view.yearSpan} />
        <RatioTile ratio={recentRatio} />
      </div>

      <div className="grid">
        <div className="span-2">
          <PrevalenceScatter focus={view.focus} context={view.context} focusLabel={focusLabel} />
        </div>
        <div className="span-2">
          <WorldMap countries={view.map} showHighlight={isHighlighting} title={mapTitle(data)} />
        </div>
        <DecadeLine
          title={
            decadeValues.length >= 2
              ? `Average prevalence went from ${decadeValues[0]} to ${decadeValues.at(-1)} per 1,000`
              : "Prevalence by decade"
          }
          subtitle="Average reported cases per 1,000, by decade of publication"
          rows={view.decades}
          valueLabel="Avg per 1,000"
          focusLabel={focusLabel}
          showComparison={isHighlighting}
        />
        <DecadeLine
          title={
            ratioValues.length
              ? `About ${Math.round(ratioValues.reduce((a, b) => a + b, 0) / ratioValues.length)} boys for every girl`
              : "Male to female ratio"
          }
          subtitle="Average male:female ratio by decade, for the studies that report it"
          rows={view.sexRatio}
          valueLabel="Male:female"
          focusLabel={focusLabel}
          showComparison={isHighlighting}
        />
        <CountryBars countries={view.countries} />
        <SampleSizeBars rows={view.sampleSize} focusLabel={focusLabel} showComparison={isHighlighting} />
      </div>

      <p className="footnote">
        Data: CDC, Autism Prevalence Studies data table (data.cdc.gov, dataset 9mw4-6adp), public domain. Each value is
        what one published study reported; studies differ in age range, method and case definition, so these are not
        country-level rates. Query results generated {new Date(data.generatedAt).toLocaleDateString("en-GB")}.
      </p>
    </>
  );
};

export const DashboardPage = () => {
  const state = useDashboardData();
  if (state.status === "loading") return <p className="status">Loading data…</p>;
  if (state.status === "error") return <p className="status error">{state.message}</p>;
  return <Dashboard data={state.data} />;
};
