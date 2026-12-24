import { EffectBars } from "../charts/EffectBars";
import { FactorBars } from "../charts/FactorBars";
import { ModelComparison } from "../charts/ModelComparison";
import { PredictedVsActual } from "../charts/PredictedVsActual";
import { FindingCards } from "../components/FindingCards";
import { Foldout } from "../components/Foldout";
import { GuessGame } from "../components/GuessGame";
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

        <section className="card method-notes">
          <h2>How this was done</h2>
          <p>
            Each row is one study. The target is the log of reported prevalence per 1,000, because results span three
            orders of magnitude and effects read naturally as "times higher". The features are publication year, sample
            size (log), world region, the diagnostic criterion and the way cases were found (both grouped from free text
            into a handful of groups) and the youngest and oldest age covered. {results.studies} studies have a sample size
            and go into the model.
          </p>
          <p>
            Scores come from {results.cv}, so every number on this page is measured on studies the model did not see.
            To see how much a factor adds, I left it out, refitted and measured the drop. The effect sizes come from one
            ordinary least squares fit on all {results.studies} studies.
          </p>
          <p>
            Two things to keep in mind. Diagnostic criteria changed over time, so criterion and year carry much of the
            same information. The model can't tell them apart, and that's why the criterion explains a lot on its own but
            adds nothing next to year. And this is about association: a region that reports less is not necessarily a
            region with less autism. Some groups are small (Africa has 3 studies), which the wide intervals show.
          </p>
          <p>
            The code is in <code>analysis/</code> in the repository: <code>prepare_features.py</code> groups the free text
            and <code>model.py</code> fits the models, with scikit-learn and statsmodels.
          </p>
        </section>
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
