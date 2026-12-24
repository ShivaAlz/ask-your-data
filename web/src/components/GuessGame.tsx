import { useMemo, useState } from "react";
import { formatRate } from "../data/format";
import { describeMiss, missOf } from "../data/modelScores";
import type { Prediction } from "../data/useModelResults";

// Rates go from 0.08 to 44 per 1,000, so the line is on a log scale: each step to the right multiplies.
const MIN_LOG = Math.log10(0.05);
const MAX_LOG = Math.log10(50);
const TICKS = [0.1, 1, 10, 50];
const START_GUESS = 1;
// Enough studies to have seen a new one and an old one.
const ROUNDS_BEFORE_LESSON = 3;

type Score = { you: number; model: number };

const shuffle = <T,>(items: T[]) =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

const positionOf = (value: number) => `${((Math.log10(value) - MIN_LOG) / (MAX_LOG - MIN_LOG)) * 100}%`;

const quartilesOf = (studies: Prediction[]) => {
  const sorted = studies.map((s) => s.actual).sort((a, b) => a - b);
  return [0.25, 0.75].map((share) => sorted[Math.floor(share * (sorted.length - 1))]);
};

type AnswerRowProps = { label: string; value: number | null; kind: "model" | "study" };

const AnswerRow = ({ label, value, kind }: AnswerRowProps) => (
  <div className="guess-row">
    <span className="guess-label">{label}</span>
    <div className="guess-track">
      {value !== null && <span className={`guess-dot is-${kind}`} style={{ left: positionOf(value) }} />}
    </div>
    <strong className="guess-value">{value === null ? "?" : formatRate(value)}</strong>
  </div>
);

// Shows a real study without its result. The visitor guesses first, then sees the model's guess and the real number.
export const GuessGame = ({ predictions }: { predictions: Prediction[] }) => {
  const [studies] = useState(() => shuffle(predictions));
  const [low, high] = useMemo(() => quartilesOf(predictions), [predictions]);
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState(START_GUESS);
  const [isRevealed, setIsRevealed] = useState(false);
  const [score, setScore] = useState<Score>({ you: 0, model: 0 });

  const study = studies[round % studies.length];
  const yourMiss = missOf(guess, study.actual);
  const modelMiss = missOf(study.predicted, study.actual);
  const winner = Math.abs(yourMiss - modelMiss) < 0.05 ? null : yourMiss < modelMiss ? "you" : "model";
  const seen = round + (isRevealed ? 1 : 0);

  const reveal = () => {
    setIsRevealed(true);
    if (winner) setScore((current) => ({ ...current, [winner]: current[winner] + 1 }));
  };

  const next = () => {
    setRound((current) => current + 1);
    setGuess(START_GUESS);
    setIsRevealed(false);
  };

  return (
    <section className="card guess">
      <h2>You vs the model</h2>
      <p className="subtitle">
        A real study, without its result. How many children in 1,000 did it report as autistic? Half of the studies here
        say between {formatRate(low)} and {formatRate(high)}.
      </p>

      <div className="guess-study">
        <h3>
          {study.country}, {study.year}
        </h3>
        <dl>
          <div>
            <dt>People studied</dt>
            <dd>{study.sample_size.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt>Diagnosis based on</dt>
            <dd>{study.criterion_group}</dd>
          </div>
          <div>
            <dt>Cases found through</dt>
            <dd>{study.method_group}</dd>
          </div>
        </dl>
      </div>

      <div className="guess-board">
        <div className="guess-row">
          <label className="guess-label" htmlFor="guess">
            Your guess
          </label>
          <input
            id="guess"
            type="range"
            min={MIN_LOG}
            max={MAX_LOG}
            step={0.01}
            value={Math.log10(guess)}
            aria-valuetext={`${formatRate(guess)} per 1,000`}
            disabled={isRevealed}
            onChange={(event) => setGuess(10 ** Number(event.target.value))}
          />
          <strong className="guess-value">{formatRate(guess)}</strong>
        </div>
        <AnswerRow label="The model" value={isRevealed ? study.predicted : null} kind="model" />
        <AnswerRow label="The study" value={isRevealed ? study.actual : null} kind="study" />
        <div className="guess-row guess-ticks" aria-hidden="true">
          <span />
          <div className="guess-track">
            {TICKS.map((tick) => (
              <span key={tick} style={{ left: positionOf(tick) }}>
                {tick}
              </span>
            ))}
          </div>
          <span />
        </div>
      </div>

      <div className="guess-footer">
        {/* One button for both steps, so the keyboard stays on it. */}
        <button type="button" className="ask-button" onClick={isRevealed ? next : reveal}>
          {isRevealed ? "Next study" : "Show the answer"}
        </button>
        <div className="guess-verdict" role="status">
          {isRevealed ? (
            <p>
              <strong>{winner === "you" ? "You were closer." : winner === "model" ? "The model was closer." : "A tie."}</strong>{" "}
              {study.author} reported {formatRate(study.actual)} per 1,000. You were {describeMiss(guess, study.actual)},
              the model {describeMiss(study.predicted, study.actual)}.
            </p>
          ) : (
            <p>The model made its guess without having seen this study.</p>
          )}
          {seen > 0 && (
            <p>
              Closer so far: you {score.you}, the model {score.model}.
              {seen >= ROUNDS_BEFORE_LESSON && " A tip: newer studies tend to report more, and bigger ones less."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
