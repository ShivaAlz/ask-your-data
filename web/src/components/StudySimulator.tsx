import { useMemo, useState } from "react";
import {
  predictPerThousand,
  type Coefficients,
  type Prediction,
  type StudyInput,
} from "../data/useModelResults";
import { OneInN } from "./OneInN";

const MIN_YEAR = 1966;
const MAX_YEAR = 2022;
// The slider moves on a log scale: 10^2.5 (about 300) to 10^7.5 (about 30 million).
const MIN_LOG_SIZE = 2.5;
const MAX_LOG_SIZE = 7.5;
// About 8 in 10 studies fall within ±1.28 residual standard deviations.
const RANGE_Z = 1.28;

const DEFAULT_INPUT: StudyInput = {
  year: 2015,
  sampleSize: 50_000,
  region: "Europe",
  criterion: "DSM-IV",
  method: "Health, school or service records",
};

const roundSampleSize = (value: number) => {
  const digits = Math.max(0, Math.floor(Math.log10(value)) - 1);
  return Math.round(value / 10 ** digits) * 10 ** digits;
};

const formatRate = (value: number) => (value < 1 ? value.toFixed(2) : value < 10 ? value.toFixed(1) : String(Math.round(value)));

const pickRandom = (predictions: Prediction[], current: Prediction | null) => {
  const others = predictions.filter((p) => p !== current);
  return others[Math.floor(Math.random() * others.length)];
};

type SelectProps = { label: string; value: string; options: string[]; onChange: (value: string) => void };

const Select = ({ label, value, options, onChange }: SelectProps) => (
  <label className="sim-field">
    <span className="sim-label">{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  </label>
);

type StudySimulatorProps = { coefficients: Coefficients; predictions: Prediction[] };

export const StudySimulator = ({ coefficients, predictions }: StudySimulatorProps) => {
  const [input, setInput] = useState<StudyInput>(DEFAULT_INPUT);
  const [realStudy, setRealStudy] = useState<Prediction | null>(null);

  const update = (change: Partial<StudyInput>) => {
    setInput((current) => ({ ...current, ...change }));
    setRealStudy(null);
  };

  const loadRealStudy = () => {
    const study = pickRandom(predictions, realStudy);
    setInput({
      year: study.year,
      sampleSize: study.sample_size,
      region: study.region,
      criterion: study.criterion_group,
      method: study.method_group,
    });
    setRealStudy(study);
  };

  const predicted = predictPerThousand(coefficients, input);
  const spread = Math.exp(RANGE_Z * coefficients.residual_sd);

  const similar = useMemo(
    () => predictions.filter((p) => p.region === input.region && Math.abs(p.year - input.year) <= 5),
    [predictions, input.region, input.year],
  );
  const regions = Object.keys(coefficients.levels.region);
  const criteria = Object.keys(coefficients.levels.criterion_group);
  const methods = Object.keys(coefficients.levels.method_group);

  return (
    <section className="card simulator">
      <header className="card-header">
        <div>
          <h2>Design a study and see what the model expects</h2>
          <p className="subtitle">
            Change when, where and how a study is done. The number is what the model predicts such a study would report.
          </p>
        </div>
        <button type="button" className="ghost-button" onClick={loadRealStudy}>
          Try a real study
        </button>
      </header>

      <div className="sim-body">
        <div className="sim-controls">
          <label className="sim-field">
            <span className="sim-label">
              Published in <strong>{input.year}</strong>
            </span>
            <input
              type="range"
              min={MIN_YEAR}
              max={MAX_YEAR}
              value={input.year}
              onChange={(event) => update({ year: Number(event.target.value) })}
            />
          </label>
          <label className="sim-field">
            <span className="sim-label">
              Children in the study <strong>{input.sampleSize.toLocaleString("en-US")}</strong>
            </span>
            <input
              type="range"
              min={MIN_LOG_SIZE}
              max={MAX_LOG_SIZE}
              step={0.05}
              value={Math.log10(input.sampleSize)}
              onChange={(event) => update({ sampleSize: roundSampleSize(10 ** Number(event.target.value)) })}
            />
          </label>
          <Select label="Region" value={input.region} options={regions} onChange={(region) => update({ region })} />
          <Select
            label="Diagnostic criterion"
            value={input.criterion}
            options={criteria}
            onChange={(criterion) => update({ criterion })}
          />
          <Select label="How cases were found" value={input.method} options={methods} onChange={(method) => update({ method })} />
        </div>

        <div className="sim-result" aria-live="polite">
          <p className="sim-kicker">The model expects</p>
          <p className="sim-number">
            {formatRate(predicted)} <span>per 1,000</span>
          </p>
          <p className="sim-range">
            8 in 10 studies like this would land between {formatRate(predicted / spread)} and{" "}
            {formatRate(predicted * spread)}.
          </p>
          {realStudy && (
            <p className="sim-real">
              <strong>
                {realStudy.author} ({realStudy.year}, {realStudy.country})
              </strong>{" "}
              actually reported <strong>{formatRate(realStudy.actual)}</strong> per 1,000.{" "}
              {realStudy.actual / predicted > 2 || realStudy.actual / predicted < 0.5
                ? "The model is off by more than 2× here."
                : "Within 2× of the model."}
            </p>
          )}
          <OneInN perThousand={predicted} earlyPerThousand={null} caption="children in a study like this." />
          <p className="sim-note">
            {similar.length > 0
              ? `${similar.length} real ${similar.length === 1 ? "study" : "studies"} from ${input.region} were published within 5 years of ${input.year}.`
              : `No real study from ${input.region} was published within 5 years of ${input.year}, so this is the model guessing outside the data.`}
          </p>
        </div>
      </div>
    </section>
  );
};
