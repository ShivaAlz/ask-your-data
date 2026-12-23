import { median } from "../data/aggregate";
import type { Study } from "../data/types";

const EARLY_BEFORE = 1990;
const RECENT_FROM = 2015;

const medianOf = (studies: Study[]) => median(studies.map((s) => s.prevalence_per_1000)) ?? 0;

// The headline: how far apart early and recent studies are. Always about every study, whatever the panel shows.
export const Hero = ({ studies }: { studies: Study[] }) => {
  const early = studies.filter((s) => s.year_published < EARLY_BEFORE);
  const recent = studies.filter((s) => s.year_published >= RECENT_FROM);
  const earlyMedian = medianOf(early);
  const recentMedian = medianOf(recent);

  return (
    <section className="hero">
      <div className="hero-text">
        <p className="kicker">All studies</p>
        <p className="hero-question">How has reported autism prevalence changed over time?</p>
        <h2 className="hero-headline">
          Studies since {RECENT_FROM} report about <em>{Math.round(recentMedian / earlyMedian)}×</em> the autism
          prevalence of studies before {EARLY_BEFORE}.
        </h2>
        <p className="hero-body">
          Median {earlyMedian.toFixed(2)} per 1,000 in {early.length} studies published before {EARLY_BEFORE}, against{" "}
          {recentMedian.toFixed(1)} per 1,000 in {recent.length} studies since {RECENT_FROM}. A large part of the rise is
          usually linked to wider diagnostic criteria, more awareness and better screening, so it shows a change in who
          gets counted as much as anything else.
        </p>
        <a className="ask-link" href="#/ask">
          Ask this data a question
        </a>
      </div>
    </section>
  );
};
