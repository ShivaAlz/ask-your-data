import { median } from "./aggregate";
import type { Study } from "./types";

// Decades of publication. The five studies before 1980 share one step: the 1960s have a single study.
export const PERIODS = [
  { label: "Before 1980", short: "<1980", from: 1960, to: 1979 },
  { label: "1980s", short: "1980s", from: 1980, to: 1989 },
  { label: "1990s", short: "1990s", from: 1990, to: 1999 },
  { label: "2000s", short: "2000s", from: 2000, to: 2009 },
  { label: "2010s", short: "2010s", from: 2010, to: 2019 },
  { label: "2020s", short: "2020s", from: 2020, to: 2029 },
] as const;

export type Period = (typeof PERIODS)[number];

export const isInPeriod = (study: Study, period: Period) =>
  study.year_published >= period.from && study.year_published <= period.to;

export const summarizePeriod = (studies: Study[], period: Period) => {
  const inPeriod = studies.filter((study) => isInPeriod(study, period));
  return { count: inPeriod.length, perThousand: median(inPeriod.map((study) => study.prevalence_per_1000)) };
};
