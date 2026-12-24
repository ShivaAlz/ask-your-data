import { median } from "./aggregate";
import type { Prediction } from "./useModelResults";

// How many times too high or too low, always 1 or more.
export const missOf = (guess: number, actual: number) => Math.max(guess / actual, actual / guess);

export const describeMiss = (guess: number, actual: number) => {
  const miss = missOf(guess, actual);
  if (miss < 1.05) return "spot on";
  return `${miss < 10 ? miss.toFixed(1) : Math.round(miss)}× too ${guess > actual ? "high" : "low"}`;
};

export const isWithinTwice = (guess: number, actual: number) => missOf(guess, actual) <= 2;

const percentWithinTwice = (studies: Prediction[], guessFor: (study: Prediction) => number) =>
  Math.round((studies.filter((s) => isWithinTwice(guessFor(s), s.actual)).length / studies.length) * 100);

// How often the model comes close, and how often one fixed guess does. The first number means little without the second.
export const closeGuesses = (studies: Prediction[]) => {
  const middle = median(studies.map((s) => s.actual)) ?? 0;
  return {
    model: percentWithinTwice(studies, (s) => s.predicted),
    middle: percentWithinTwice(studies, () => middle),
  };
};
