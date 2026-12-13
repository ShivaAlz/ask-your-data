import { useEffect, useState } from "react";

// Recharts and the map take colors as props, so read the CSS custom properties from index.css
// and re-read them when the OS switches between light and dark.

export type ChartColors = {
  series: string;
  context: string;
  surface: string;
  grid: string;
  axis: string;
  textSecondary: string;
  mapEmpty: string;
  sequential: string[];
};

const readColors = (): ChartColors => {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    series: read("--series-1"),
    context: read("--context"),
    surface: read("--surface-1"),
    grid: read("--grid"),
    axis: read("--axis"),
    textSecondary: read("--text-secondary"),
    mapEmpty: read("--map-empty"),
    sequential: [1, 2, 3, 4, 5].map((step) => read(`--seq-${step}`)),
  };
};

export const useChartColors = (): ChartColors => {
  const [colors, setColors] = useState(readColors);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setColors(readColors());
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return colors;
};
