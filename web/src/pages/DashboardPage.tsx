import { lazy, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { WorldMap } from "../charts/WorldMap";
import { Crowd } from "../components/Crowd";
import { Hero } from "../components/Hero";
import { Icon } from "../components/Icon";
import { LazyPart } from "../components/LazyPart";
import { Limits } from "../components/Limits";
import { PanelControls } from "../components/PanelControls";
import { RatioTile } from "../components/RatioTile";
import { RegionFilter } from "../components/RegionFilter";
import { StatTile } from "../components/StatTile";
import {
  compare,
  filterStudies,
  mapNameOf,
  prevalenceByDecade,
  prevalenceBySampleSize,
  sexRatioByDecade,
  shareOfTopRegions,
  studiesByMapCountry,
  topCountries,
} from "../data/aggregate";
import { isInPeriod, PERIODS } from "../data/periods";
import { REGIONS, type DashboardData, type Region } from "../data/types";
import { useDashboardData } from "../data/useDashboardData";

// These four use the chart library, so they load after the text, the children and the map.
const CountryBars = lazy(() => import("../charts/CountryBars").then((file) => ({ default: file.CountryBars })));
const DecadeLine = lazy(() => import("../charts/DecadeLine").then((file) => ({ default: file.DecadeLine })));
const PrevalenceScatter = lazy(() => import("../charts/PrevalenceScatter").then((file) => ({ default: file.PrevalenceScatter })));
const SampleSizeBars = lazy(() => import("../charts/SampleSizeBars").then((file) => ({ default: file.SampleSizeBars })));

// An empty card about as tall as the chart, so the page below does not jump when the chart arrives.
const ChartPart = ({ height, children }: { height: number; children: ReactNode }) => (
  <LazyPart waiting={<div className="card" style={{ minHeight: height }} />}>{children}</LazyPart>
);

const ALL_REGIONS: ReadonlySet<Region> = new Set(REGIONS);

const describeRegions = (highlighted: ReadonlySet<Region>) => {
  if (highlighted.size === 0) return "All regions";
  const names = REGIONS.filter((region) => highlighted.has(region));
  return names.length <= 2 ? names.join(" and ") : `${names.length} regions`;
};

const mapTitle = (data: DashboardData) =>
  `${shareOfTopRegions(data.studies)}% of the studies come from North America and Europe`;

const SectionHead = ({ title, text }: { title: string; text: string }) => (
  <div className="section-head">
    <h2>{title}</h2>
    <p>{text}</p>
  </div>
);

const Dashboard = ({ data }: { data: DashboardData }) => {
  const [highlighted, setHighlighted] = useState<Set<Region>>(() => new Set());
  // Every view in the panel shares these two. The period is an index into PERIODS, null means all years.
  const [periodIndex, setPeriodIndex] = useState<number | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  // The slider moves first and the views follow, so drawing them does not hold up the slider.
  const shownIndex = useDeferredValue(periodIndex);
  const period = shownIndex === null ? null : PERIODS[shownIndex];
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
      countryCount: new Set(focus.map(mapNameOf)).size,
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
    };
  }, [data, focusRegions, isHighlighting]);

  const mapCountries = useMemo(
    () => studiesByMapCountry(data.studies, focusRegions, period),
    [data, focusRegions, period],
  );
  const countryNames = useMemo(() => [...new Set(data.studies.map(mapNameOf))].sort(), [data]);
  const linked = useMemo(() => {
    if (country === null) return { focus: view.focus, context: view.context };
    return {
      focus: data.studies.filter((study) => mapNameOf(study) === country),
      context: data.studies.filter((study) => mapNameOf(study) !== country),
    };
  }, [data, view, country]);

  const selected = useMemo(
    () => (period ? linked.focus.filter((study) => isInPeriod(study, period)) : linked.focus),
    [linked, period],
  );

  // A country and a region would compete for the same highlight, so picking a region drops the country.
  const changeRegions = (next: Set<Region>) => {
    setHighlighted(next);
    setCountry(null);
  };

  // The region stays, because it belongs to the whole page and not to the panel.
  const clearPanel = () => {
    setCountry(null);
    setPeriodIndex(null);
  };

  const ratioValues = view.sexRatio.map((row) => (isHighlighting ? row.focus : row.all)).filter((v): v is number => v != null);
  const recentRatio = ratioValues.at(-1);
  const decadeValues = view.decades.map((row) => (isHighlighting ? row.focus : row.all)).filter((v): v is number => v != null);

  return (
    <>
      <Hero studies={data.studies} />

      {/* The region row sticks only inside this block, because the limits do not follow the region. */}
      <div>
        <SectionHead title="Pick a region" text="All the charts below follow it, and the map zooms in." />
        <RegionFilter highlighted={highlighted} onChange={changeRegions} />

        <section className="panel" aria-labelledby="panel-title">
          <h2 id="panel-title">Explore by decade and country</h2>
          <p className="panel-text">The children, the map and the chart change together.</p>
          <ul className="panel-hints">
            <li>
              <Icon name="play" /> Play the decades
            </li>
            <li>
              <Icon name="pin" /> Click a country on the map
            </li>
          </ul>
          <PanelControls
            period={periodIndex}
            onPeriodChange={setPeriodIndex}
            countries={countryNames}
            country={country}
            onCountryChange={setCountry}
            regionLabel={isHighlighting ? focusLabel : null}
            studyCount={selected.length}
            onClear={clearPanel}
          />
          <div className="grid">
            <Crowd studies={selected} />
            <WorldMap
              countries={mapCountries}
              showHighlight={isHighlighting}
              title={mapTitle(data)}
              period={period}
              selected={country}
              onSelect={setCountry}
            />
            <div className="span-2">
              <ChartPart height={565}>
                <PrevalenceScatter
                  focus={linked.focus}
                  context={linked.context}
                  focusLabel={country ?? focusLabel}
                  period={period}
                />
              </ChartPart>
            </div>
          </div>
        </section>

        <SectionHead
          title={isHighlighting ? `More about ${focusLabel}` : "More about these studies"}
          text="These charts follow the region, but not the decade or the country."
        />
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

        <SectionHead title="Over time" text="Averages by decade of publication." />
        <div className="grid">
          <ChartPart height={351}>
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
          </ChartPart>
          <ChartPart height={351}>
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
          </ChartPart>
        </div>

        <SectionHead
          title="Countries and study size"
          text="Which countries publish the most, and whether small and large studies report different numbers."
        />
        <div className="grid">
          <ChartPart height={472}>
            <CountryBars countries={view.countries} />
          </ChartPart>
          <ChartPart height={472}>
            <SampleSizeBars rows={view.sampleSize} focusLabel={focusLabel} showComparison={isHighlighting} />
          </ChartPart>
        </div>
      </div>

      <Limits data={data} />
    </>
  );
};

export const DashboardPage = () => {
  const state = useDashboardData();
  if (state.status === "loading") return <p className="status page-loading">Loading data…</p>;
  if (state.status === "error") return <p className="status error">{state.message}</p>;
  return <Dashboard data={state.data} />;
};
