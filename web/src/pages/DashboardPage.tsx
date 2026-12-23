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
import { PERIODS } from "../data/periods";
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

const SectionHead = ({ title, text }: { title: string; text: string }) => (
  <div className="section-head">
    <h2>{title}</h2>
    <p>{text}</p>
  </div>
);

const Limits = ({ data }: { data: DashboardData }) => {
  const studiesIn = (region: Region) => data.studies.filter((s) => s.region === region).length;
  const smallest = [...REGIONS].sort((a, b) => studiesIn(a) - studiesIn(b))[0];
  const withoutSampleSize = data.studies.filter((s) => s.sample_size == null).length;

  return (
    <section className="card limits">
      <h2>Limits</h2>
      <ul>
        <li>
          Every value is what one published study reported. Studies differ in age range, case definition and how they
          found cases, so none of these numbers is a national rate.
        </li>
        <li>
          {mapTitle(data)}. {smallest} has {studiesIn(smallest)}, so regional comparisons outside those two rest on few
          studies.
        </li>
        <li>
          The rise over time mixes wider criteria, more awareness and better screening with any real change. This data
          cannot separate them.
        </li>
        <li>
          {withoutSampleSize} studies give no sample size, and many give no male to female ratio. Charts that need those
          fields leave those studies out.
        </li>
      </ul>
      <p className="footnote">
        Data: CDC, Autism Prevalence Studies data table (data.cdc.gov, dataset 9mw4-6adp), public domain. Query results
        generated {new Date(data.generatedAt).toLocaleDateString("en-GB")}. The <a href="#/model">Model</a> page tests
        which study features explain the differences.
      </p>
    </section>
  );
};

const Dashboard = ({ data }: { data: DashboardData }) => {
  const [highlighted, setHighlighted] = useState<Set<Region>>(() => new Set());
  // Index into PERIODS, or null until someone moves the timeline: then the scatter shows all years alike.
  const [period, setPeriod] = useState<number | null>(null);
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
      <Hero studies={view.focus} scopeLabel={focusLabel} period={period} onPeriodChange={setPeriod} />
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

      <SectionHead title="Over time" text="Each dot is one study. Read together, they show how the reported numbers moved as definitions widened." />
      <div className="grid">
        <div className="span-2">
          <PrevalenceScatter
            focus={view.focus}
            context={view.context}
            focusLabel={focusLabel}
            period={period === null ? null : PERIODS[period]}
            onClearPeriod={() => setPeriod(null)}
          />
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
      </div>

      <SectionHead
        title="Where the studies were done"
        text="The map and the country chart count studies, so a dark country has many studies, not more autism. The last chart compares small and large studies."
      />
      <div className="grid">
        <div className="span-2">
          <WorldMap countries={view.map} showHighlight={isHighlighting} title={mapTitle(data)} />
        </div>
        <CountryBars countries={view.countries} />
        <SampleSizeBars rows={view.sampleSize} focusLabel={focusLabel} showComparison={isHighlighting} />
      </div>

      <Limits data={data} />
    </>
  );
};

export const DashboardPage = () => {
  const state = useDashboardData();
  if (state.status === "loading") return <p className="status">Loading data…</p>;
  if (state.status === "error") return <p className="status error">{state.message}</p>;
  return <Dashboard data={state.data} />;
};
