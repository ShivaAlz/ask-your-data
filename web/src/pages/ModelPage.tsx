import { EffectsForest } from "../charts/EffectsForest";
import { FactorBars } from "../charts/FactorBars";
import { ModelComparison } from "../charts/ModelComparison";
import { PredictedVsActual } from "../charts/PredictedVsActual";
import { FindingCards } from "../components/FindingCards";
import { StudySimulator } from "../components/StudySimulator";
import { useModelResults, type ModelResults } from "../data/useModelResults";

const Model = ({ results }: { results: ModelResults }) => {
  const linear = results.models["Linear, all factors"];
  const yearOnly = results.models["Year only (linear)"];
  const year = results.effects.find((e) => e.factor === "Publication year");
  const size = results.effects.find((e) => e.factor === "Sample size");

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="kicker">Model</p>
          <h2 className="hero-headline">
            Why do studies disagree? Mostly <em>when</em> they were published.
          </h2>
          <p className="hero-body">
            Published prevalence ranges from under 1 to over 40 per 1,000. A linear model on six study features explains{" "}
            {Math.round(linear.r2 * 100)}% of those differences on studies it was not trained on, and publication year
            alone explains {Math.round(yearOnly.r2 * 100)}%.
            {year && size && (
              <>
                {" "}
                With everything else held fixed, each later year adds about {Math.round((year.times - 1) * 100)}% and a
                study 10 times larger reports about {size.times}× as much.
              </>
            )}
          </p>
        </div>
      </section>

      <FindingCards results={results} />
      <StudySimulator coefficients={results.coefficients} predictions={results.predictions} />

      <div className="grid">
        <div className="span-2">
          <FactorBars factors={results.factors} />
        </div>
        <div className="span-2">
          <EffectsForest effects={results.effects} />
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
    </>
  );
};

export const ModelPage = () => {
  const state = useModelResults();
  if (state.status === "loading") return <p className="status">Loading model results…</p>;
  if (state.status === "error") return <p className="status error">{state.message}</p>;
  return <Model results={state.results} />;
};
