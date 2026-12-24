// A rate per 1,000: more decimals for small ones, where they matter.
export const formatRate = (value: number) =>
  value < 1 ? value.toFixed(2) : value < 10 ? value.toFixed(1) : String(Math.round(value));
