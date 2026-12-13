import type { ModelResults } from "../data/useModelResults";

type Finding = { value: string; headline: string; body: string };

const findEffect = (results: ModelResults, level: string) => results.effects.find((e) => e.level === level);

const buildFindings = (results: ModelResults): Finding[] => {
  const year = findEffect(results, "One year later");
  const size = findEffect(results, "10 times larger study");
  const northAmerica = findEffect(results, "North America");
  const criterion = results.factors.find((f) => f.factor === "Diagnostic criterion");
  const findings: Finding[] = [];

  if (year) {
    findings.push({
      value: `+${Math.round((year.times - 1) * 100)}%`,
      headline: "per year of publication",
      body: "The biggest reason studies disagree is time. Over the same years the definition of autism widened and screening got better, and this data can't tell those apart from a real rise.",
    });
  }
  if (size) {
    findings.push({
      value: size.times < 0.6 && size.times > 0.4 ? "½" : `${size.times}×`,
      headline: "for a study 10 times larger",
      body: "A study of 100,000 children typically finds about half the rate of one with 10,000. Small studies can examine each child; large ones mostly count children who already have a diagnosis.",
    });
  }
  if (northAmerica) {
    findings.push({
      value: `${northAmerica.times}×`,
      headline: "North America vs Europe",
      body: "Same year, same size. Studies from South Asia, the Middle East and Latin America report a third or less. That likely says more about who gets diagnosed than about how many children are autistic.",
    });
  }
  if (criterion) {
    findings.push({
      value: `${Math.round(Math.max(0, criterion.r2_lost_when_dropped) * 100)}%`,
      headline: "added by the diagnostic manual",
      body: `On its own the manual explains ${Math.round(criterion.r2_alone * 100)}% of the differences. But each manual belongs to its own decade, so once the year is known it adds nothing.`,
    });
  }
  return findings;
};

export const FindingCards = ({ results }: { results: ModelResults }) => (
  <section className="findings" aria-label="Findings in plain words">
    {buildFindings(results).map((finding) => (
      <article key={finding.headline} className="finding-card">
        <div className="finding-value">{finding.value}</div>
        <h3 className="finding-headline">{finding.headline}</h3>
        <p className="finding-body">{finding.body}</p>
      </article>
    ))}
  </section>
);
