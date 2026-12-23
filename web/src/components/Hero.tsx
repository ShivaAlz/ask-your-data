import { median } from "../data/aggregate";
import type { Study } from "../data/types";
import { CrowdTimeline } from "./CrowdTimeline";

const EARLY_BEFORE = 1990;
const RECENT_FROM = 2015;

type HeroProps = {
  studies: Study[];
  scopeLabel: string;
  period: number | null;
  onPeriodChange: (period: number | null) => void;
};

const medianOf = (studies: Study[]) => median(studies.map((s) => s.prevalence_per_1000));

// The headline: how far apart early and recent studies are, for whatever is highlighted.
export const Hero = ({ studies, scopeLabel, period, onPeriodChange }: HeroProps) => {
  const early = studies.filter((s) => s.year_published < EARLY_BEFORE);
  const recent = studies.filter((s) => s.year_published >= RECENT_FROM);
  const earlyMedian = medianOf(early);
  const recentMedian = medianOf(recent);
  const canCompare = earlyMedian != null && recentMedian != null && early.length >= 3 && recent.length >= 3;

  return (
    <section className="hero">
      <div className="hero-text">
      <p className="kicker">{scopeLabel}</p>
      <p className="hero-question">How has reported autism prevalence changed over time?</p>
      {canCompare ? (
        <>
          <h2 className="hero-headline">
            Studies since {RECENT_FROM} report about <em>{Math.round(recentMedian / earlyMedian)}×</em> the autism
            prevalence of studies before {EARLY_BEFORE}.
          </h2>
          <p className="hero-body">
            Median {earlyMedian.toFixed(2)} per 1,000 in {early.length} studies published before {EARLY_BEFORE}, against{" "}
            {recentMedian.toFixed(1)} per 1,000 in {recent.length} studies since {RECENT_FROM}. A large part of the rise is usually linked to
            wider diagnostic criteria, more awareness and better screening, so it shows a change in who gets counted as
            much as anything else.
          </p>
        </>
      ) : (
        <>
          <h2 className="hero-headline">
            {recentMedian != null ? (
              <>
                Studies since {RECENT_FROM} report a median of <em>{recentMedian.toFixed(1)}</em> per 1,000.
              </>
            ) : (
              <>{studies.length} published studies in this selection.</>
            )}
          </h2>
          <p className="hero-body">
            Too few early studies here to compare decades. Highlight more regions, or all of them, to see the long-term
            change.
          </p>
        </>
      )}
        <a className="ask-link" href="#/ask">
          Ask this data a question
        </a>
      </div>
      <CrowdTimeline studies={studies} period={period} onPeriodChange={onPeriodChange} />
    </section>
  );
};
