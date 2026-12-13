import { useEffect, useState } from "react";
import type {
  CountryRow,
  DashboardData,
  DecadeRow,
  QueryFile,
  SampleSizeRow,
  SexRatioRow,
  Study,
} from "./types";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: DashboardData };

const fetchQueryFile = async <Row>(name: string): Promise<QueryFile<Row>> => {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!response.ok) throw new Error(`Could not load ${name}.json (${response.status})`);
  return response.json() as Promise<QueryFile<Row>>;
};

const loadDashboardData = async (): Promise<DashboardData> => {
  const [studies, byCountry, byDecade, sexRatio, bySampleSize] = await Promise.all([
    fetchQueryFile<Study>("studies"),
    fetchQueryFile<CountryRow>("by_country"),
    fetchQueryFile<DecadeRow>("by_decade"),
    fetchQueryFile<SexRatioRow>("sex_ratio"),
    fetchQueryFile<SampleSizeRow>("by_sample_size"),
  ]);
  return {
    studies: studies.rows,
    byCountry: byCountry.rows,
    byDecade: byDecade.rows,
    sexRatio: sexRatio.rows,
    bySampleSize: bySampleSize.rows,
    generatedAt: studies.generatedAt,
  };
};

export const useDashboardData = (): LoadState => {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadDashboardData()
      .then((data) => !cancelled && setState({ status: "ready", data }))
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
