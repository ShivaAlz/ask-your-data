import { EffectBars } from "../charts/EffectBars";
import { FactorBars } from "../charts/FactorBars";
import { ModelComparison } from "../charts/ModelComparison";
import { PredictedVsActual } from "../charts/PredictedVsActual";
import { FindingCards } from "../components/FindingCards";
import { Foldout } from "../components/Foldout";
import { GuessGame } from "../components/GuessGame";
import { MethodSteps } from "../components/MethodSteps";
import { StudySimulator } from "../components/StudySimulator";
import { closeGuesses } from "../data/modelScores";
import { useModelResults, type ModelResults } from "../data/useModelResults";

const Model = ({ results }: { results: ModelResults }) => {
  const close = closeGuesses(results.predictions);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="kicker">Model</p>
          <h2 className="hero-headline">
            This model has never seen a single child. It <em>still comes close</em>.
          </h2>
          <p className="hero-body">
            All it knows is when, where and how a study was done. Yet for {close.model}% of the studies it guesses the
            result to within 2×. Saying the same middle number every time manages {close.middle}%.
          </p>
        </div>
      </section>

      <GuessGame predictions={results.predictions} />
      <FindingCards results={results} />
      <StudySimulator coefficients={results.coefficients} predictions={results.predictions} />

      <section className="takeaway">
        <p>
          Next time you see an autism statistic, ask <em>when, where and how</em> they counted.
        </p>
        <a className="ask-link" href="#/ask">
          Ask this data a question
        </a>
      </section>

      <Foldout
        title="How the model works"
        text="For the curious: which facts matter, how far off the model is, and how I built it."
      >
        <div className="grid">
          <div className="span-2">
            <FactorBars factors={results.factors} />
          </div>
          <div className="span-2">
            <EffectBars effects={results.effects} />
          </div>
          <div className="span-2">
            <PredictedVsActual predictions={results.predictions} />
          </div>
          <div className="span-2">
            <ModelComparison models={results.models} cv={results.cv} />
          </div>
        </div>

        <MethodSteps studies={results.studies} cv={results.cv} />
      </Foldout>
    </>
  );
};

export const ModelPage = () => {
  const state = useModelResults();
  if (state.status === "loading") return <p className="status">Loading model results…</p>;
  if (state.status === "error") return <p className="status error">{state.message}</p>;
  return <Model results={state.results} />;
};
