// The query results are grouped by region. These helpers filter to the selected regions
// and merge the groups back together. Averages are recomputed from sums and counts,
// never by averaging averages.

import type { CountryRow, DecadeRow, Region, SampleSizeRow, SexRatioRow, Study } from "./types";

const inRegions = <Row extends { region: Region }>(rows: Row[], regions: ReadonlySet<Region>) =>
  rows.filter((row) => regions.has(row.region));

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

export const filterStudies = (studies: Study[], regions: ReadonlySet<Region>) => inRegions(studies, regions);

// Percent of the studies that come from the two regions with by far the most.
export const shareOfTopRegions = (studies: Study[]) => {
  const count = studies.filter((s) => s.region === "North America" || s.region === "Europe").length;
  return Math.round((count / studies.length) * 100);
};

export const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export type CountryPoint = { country: string; studies: number; avgPrevalence: number };

// The CDC table lists some studies under England, Scotland or Wales and others under the United Kingdom.
const UK_PARTS = new Set(["England", "Scotland", "Wales"]);

export const topCountries = (rows: CountryRow[], regions: ReadonlySet<Region>, limit: number): CountryPoint[] => {
  const totals = new Map<string, { studies: number; sum: number }>();
  for (const row of inRegions(rows, regions)) {
    const country = UK_PARTS.has(row.country) ? "United Kingdom" : row.country;
    const total = totals.get(country) ?? { studies: 0, sum: 0 };
    totals.set(country, { studies: total.studies + row.studies, sum: total.sum + row.prevalence_sum });
  }
  return [...totals.entries()]
    .map(([country, { studies, sum }]) => ({ country, studies, avgPrevalence: round(sum / studies) }))
    .sort((a, b) => b.studies - a.studies || a.country.localeCompare(b.country))
    .slice(0, limit);
};

export type DecadePoint = { decade: string; studies: number; avgPrevalence: number };

export const prevalenceByDecade = (rows: DecadeRow[], regions: ReadonlySet<Region>): DecadePoint[] => {
  const totals = new Map<number, { studies: number; sum: number }>();
  for (const row of inRegions(rows, regions)) {
    const total = totals.get(row.decade) ?? { studies: 0, sum: 0 };
    totals.set(row.decade, { studies: total.studies + row.studies, sum: total.sum + row.prevalence_sum });
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a - b)
    .map(([decade, { studies, sum }]) => ({ decade: `${decade}s`, studies, avgPrevalence: round(sum / studies) }));
};

export type SexRatioPoint = { decade: string; studies: number; avgRatio: number };

export const sexRatioByDecade = (rows: SexRatioRow[], regions: ReadonlySet<Region>): SexRatioPoint[] => {
  const totals = new Map<number, { studies: number; sum: number }>();
  for (const row of inRegions(rows, regions)) {
    const total = totals.get(row.decade) ?? { studies: 0, sum: 0 };
    totals.set(row.decade, { studies: total.studies + row.studies_with_ratio, sum: total.sum + row.ratio_sum });
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a - b)
    .map(([decade, { studies, sum }]) => ({ decade: `${decade}s`, studies, avgRatio: round(sum / studies, 1) }));
};

const SAMPLE_SIZE_BANDS = ["< 10k", "10k - 100k", "100k - 1M", "1M+"];

export type SampleSizePoint = { band: string; studies: number; avgPrevalence: number };

export const prevalenceBySampleSize = (rows: SampleSizeRow[], regions: ReadonlySet<Region>): SampleSizePoint[] =>
  SAMPLE_SIZE_BANDS.map((band) => {
    const matching = inRegions(rows, regions).filter((row) => row.sample_size_band === band);
    const studies = matching.reduce((sum, row) => sum + row.studies, 0);
    const prevalenceSum = matching.reduce((sum, row) => sum + row.prevalence_sum, 0);
    return { band, studies, avgPrevalence: studies ? round(prevalenceSum / studies) : 0 };
  }).filter((point) => point.studies > 0);

export type ComparisonRow = { key: string; focus: number | null; all: number | null; focusStudies: number; allStudies: number };

// Lines up the highlighted regions' values with the all-studies values, one row per key (decade, band).
export const compare = <Point extends { studies: number }>(
  focus: Point[],
  all: Point[],
  keyOf: (point: Point) => string,
  valueOf: (point: Point) => number,
): ComparisonRow[] =>
  all.map((allPoint) => {
    const key = keyOf(allPoint);
    const focusPoint = focus.find((point) => keyOf(point) === key);
    return {
      key,
      focus: focusPoint ? valueOf(focusPoint) : null,
      all: valueOf(allPoint),
      focusStudies: focusPoint?.studies ?? 0,
      allStudies: allPoint.studies,
    };
  });

// Names in the CDC table that differ from the names in the world-atlas map file.
const MAP_NAMES: { [country: string]: string } = {
  USA: "United States of America",
  England: "United Kingdom",
  Scotland: "United Kingdom",
  Wales: "United Kingdom",
};

export const mapNameOf = (study: Study) => MAP_NAMES[study.country] ?? study.country;

export type MapCountry = {
  name: string;
  // In the given years, or in all years when there is no period.
  studies: number;
  medianPrevalence: number;
  highlighted: boolean;
  studiedEarlier: boolean;
};

export const studiesByMapCountry = (
  studies: Study[],
  highlighted: ReadonlySet<Region>,
  years: { from: number; to: number } | null,
): MapCountry[] => {
  const byName = new Map<string, { values: number[]; highlighted: boolean; studiedEarlier: boolean }>();
  for (const study of studies) {
    const name = mapNameOf(study);
    const entry = byName.get(name) ?? { values: [], highlighted: false, studiedEarlier: false };
    const isEarlier = years !== null && study.year_published < years.from;
    const isLater = years !== null && study.year_published > years.to;
    if (!isEarlier && !isLater) entry.values.push(study.prevalence_per_1000);
    entry.studiedEarlier ||= isEarlier;
    entry.highlighted ||= highlighted.has(study.region);
    byName.set(name, entry);
  }
  return [...byName.entries()]
    .map(([name, { values, ...flags }]) => ({
      name,
      studies: values.length,
      medianPrevalence: median(values) ?? 0,
      ...flags,
    }))
    .sort((a, b) => b.studies - a.studies);
};
