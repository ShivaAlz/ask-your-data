import { type KeyboardEvent, useMemo, useState } from "react";
import { studiesAtSameSpot } from "../data/papers";
import type { Study } from "../data/types";

const BIG_STEP = 10;

// How far each key moves. Infinity means "to the end".
const STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: BIG_STEP,
  PageDown: -BIG_STEP,
  Home: -Infinity,
  End: Infinity,
};

const byYearThenValue = (a: Study, b: Study) =>
  a.year_published - b.year_published || a.prevalence_per_1000 - b.prevalence_per_1000;

const describe = (study: Study) =>
  `${study.author} (${study.year_published}), ${study.country}, ${study.prevalence_per_1000} per 1,000`;

type DotKeysOptions = { studies: Study[]; onOpen: (study: Study) => void; onClose: () => void };

// Lets the keyboard walk through the dots. To a screen reader the whole chart is one slider with a study at each stop,
// so Tab passes it in one press and not in 207.
export const useDotKeys = ({ studies, onOpen, onClose }: DotKeysOptions) => {
  const stops = useMemo(
    () => [...studies].sort(byYearThenValue).filter((study, _, all) => studiesAtSameSpot(all, study)[0] === study),
    [studies],
  );
  const [last, setLast] = useState<Study | null>(null);
  const [isActive, setIsActive] = useState(false);

  // The first dot again when a filter took the last one away.
  const index = Math.max(0, last ? stops.indexOf(studiesAtSameSpot(stops, last)[0]) : 0);
  const current = stops.at(index);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!current) return;
    const step = STEPS[event.key];
    if (step !== undefined) {
      setLast(stops[Math.min(stops.length - 1, Math.max(0, index + step))]);
      onClose();
    } else if (event.key === "Enter" || event.key === " ") {
      onOpen(current);
    } else if (event.key === "Escape") {
      onClose();
    } else {
      return;
    }
    setIsActive(true);
    event.preventDefault();
  };

  return {
    // The dot the keyboard is on, or null while someone uses the mouse.
    active: isActive && current ? current : null,
    // A click moves the keyboard to that dot too.
    moveTo: setLast,
    sliderProps: {
      role: "slider",
      tabIndex: 0,
      "aria-valuemin": 1,
      "aria-valuemax": Math.max(1, stops.length),
      "aria-valuenow": index + 1,
      "aria-valuetext": current ? describe(current) : "No studies",
      onKeyDown,
      onFocus: (event: { currentTarget: Element }) => setIsActive(event.currentTarget.matches(":focus-visible")),
      onBlur: () => setIsActive(false),
    },
  };
};
