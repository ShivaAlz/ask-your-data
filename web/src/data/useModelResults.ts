import { useEffect, useState } from "react";

// Shape of web/public/data/model.json, written by analysis/model.py.

export type ModelScore = { r2: number; r2_sd: number; typical_factor_off: number };

export type FactorContribution = { factor: string; r2_alone: number; r2_lost_when_dropped: number };

export type Effect = {
  factor: string;
  level: string;
  reference: string;
  times: number;
  low: number;
  high: number;
  p: number;
  studies: number;
};

export type Coefficients = {
  intercept: number;
  year_published: number;
  log_sample_size: number;
  levels: { criterion_group: Record<string, number>; method_group: Record<string, number>; region: Record<string, number> };
  residual_sd: number;
};

export type Prediction = {
  author: string;
  year: number;
  country: string;
  region: string;
  sample_size: number;
  criterion_group: string;
  method_group: string;
  actual: number;
  predicted: number;
};

export type StudyInput = {
  year: number;
  sampleSize: number;
  region: string;
  criterion: string;
  method: string;
};

// Same formula as the OLS fit in analysis/model.py, on the log scale.
export const predictPerThousand = (c: Coefficients, input: StudyInput) =>
  Math.exp(
    c.intercept +
      c.year_published * input.year +
      c.log_sample_size * Math.log10(input.sampleSize) +
      (c.levels.region[input.region] ?? 0) +
      (c.levels.criterion_group[input.criterion] ?? 0) +
      (c.levels.method_group[input.method] ?? 0),
  );

export type ModelResults = {
  studies: number;
  studies_left_out: string;
  cv: string;
  target: string;
  models: Record<string, ModelScore>;
  factors: FactorContribution[];
  effects: Effect[];
  coefficients: Coefficients;
  predictions: Prediction[];
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; results: ModelResults };

export const useModelResults = (): LoadState => {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/model.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load model.json (${response.status})`);
        return response.json() as Promise<ModelResults>;
      })
      .then((results) => !cancelled && setState({ status: "ready", results }))
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
};
