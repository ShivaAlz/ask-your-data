import type { Study } from "./types";

// The CDC table lost the letters "na" inside a few words, in six titles and one link.
const LOST_LETTERS: [RegExp, string][] = [
  [/\bChi\b/g, "China"],
  [/\bnatiol\b/g, "national"],
  [/\bSultate\b/g, "Sultanate"],
];

export const paperTitle = (study: Study) =>
  LOST_LETTERS.reduce((title, [broken, fixed]) => title.replace(broken, fixed), study.title);

export const paperLink = (study: Study) => study.publication_link?.replace("//jourls.", "//journals.") ?? null;

// Studies drawn on exactly the same spot of the scatter. A few pairs share a year and a value.
export const studiesAtSameSpot = (studies: Study[], study: Study) =>
  studies.filter(
    (other) =>
      other.year_published === study.year_published && other.prevalence_per_1000 === study.prevalence_per_1000,
  );
