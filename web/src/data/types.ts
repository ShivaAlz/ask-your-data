// Row shapes of the JSON files written by scripts/export-dashboard.ts (one file per query in sql/dashboard/).

export const REGIONS = [
  "Europe",
  "North America",
  "East & Southeast Asia",
  "Middle East",
  "Oceania",
  "South Asia",
  "Latin America & Caribbean",
  "Africa",
] as const;

export type Region = (typeof REGIONS)[number];

export type QueryFile<Row> = {
  query: string;
  generatedAt: string;
  rows: Row[];
};

export type Study = {
  year_published: number;
  country: string;
  region: Region;
  prevalence_per_1000: number;
  ci_lower: number | null;
  ci_upper: number | null;
  sample_size: number | null;
  author: string;
  title: string;
  publication_link: string | null;
};

export type CountryRow = {
  region: Region;
  country: string;
  studies: number;
  prevalence_sum: number;
  avg_prevalence_per_1000: number;
  total_sample_size: number | null;
};

export type DecadeRow = {
  region: Region;
  decade: number;
  studies: number;
  prevalence_sum: number;
  avg_prevalence_per_1000: number;
  median_prevalence_per_1000: number;
};

export type SexRatioRow = {
  region: Region;
  decade: number;
  studies_with_ratio: number;
  ratio_sum: number;
  avg_male_female_ratio: number;
};

export type SampleSizeRow = {
  region: Region;
  sample_size_band: string;
  studies: number;
  prevalence_sum: number;
  avg_prevalence_per_1000: number;
};

export type DashboardData = {
  studies: Study[];
  byCountry: CountryRow[];
  byDecade: DecadeRow[];
  sexRatio: SexRatioRow[];
  bySampleSize: SampleSizeRow[];
  generatedAt: string;
};
