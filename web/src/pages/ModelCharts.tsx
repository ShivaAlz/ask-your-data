import { EffectBars } from "../charts/EffectBars";
import { FactorBars } from "../charts/FactorBars";
import { ModelComparison } from "../charts/ModelComparison";
import { PredictedVsActual } from "../charts/PredictedVsActual";
import type { ModelResults } from "../data/useModelResults";

// In a file of its own, so the chart library loads after the page and does not hold up the guessing game.
export const ModelCharts = ({ results }: { results: ModelResults }) => (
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
);
