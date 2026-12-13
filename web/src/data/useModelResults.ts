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

export type ModelResults = {
  studies: number;
  studies_left_out: string;
  cv: string;
  target: string;
  models: Record<string, ModelScore>;
  factors: FactorContribution[];
  effects: Effect[];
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
