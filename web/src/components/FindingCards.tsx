import type { ModelResults } from "../data/useModelResults";

type Finding = { question: string; value: string; headline: string; body: string };

const FRACTIONS = [
  { value: 1 / 2, label: "½" },
  { value: 1 / 3, label: "⅓" },
  { value: 1 / 4, label: "¼" },
];

// "½" reads easier than "0.56×". Falls back to the number when no simple fraction is near.
const formatTimes = (times: number) =>
  FRACTIONS.find(({ value }) => Math.abs(times - value) <= 0.07)?.label ?? `${times}×`;

const buildFindings = ({ effects }: ModelResults): Finding[] => {
  const effectOf = (level: string) => effects.find((e) => e.level === level);
  const year = effectOf("One year later");
  const size = effectOf("10 times larger study");
  const southAsia = effectOf("South Asia");
  const findings: Finding[] = [];

  if (year) {
    findings.push({
      question: "When",
      value: `+${Math.round((year.times - 1) * 100)}%`,
      headline: "for each later year",
      body: "The definition of autism widened and screening got better. This data can't tell that apart from a real rise.",
    });
  }
  if (size) {
    findings.push({
      question: "How",
      value: formatTimes(size.times),
      headline: "in a study 10 times larger",
      body: "Small studies can examine each child. Large ones mostly count children who already have a diagnosis.",
    });
  }
  if (southAsia) {
    findings.push({
      question: "Where",
      value: formatTimes(southAsia.times),
      headline: "in South Asia, compared with Europe",
      body: `Based on only ${southAsia.studies} studies. It likely says more about who gets diagnosed than about how many children are autistic.`,
    });
  }
  return findings;
};

export const FindingCards = ({ results }: { results: ModelResults }) => (
  <section className="findings" aria-label="What changes the number">
    {buildFindings(results).map((finding) => (
      <article key={finding.question} className="finding-card">
        <p className="kicker">{finding.question}</p>
        <div className="finding-value">{finding.value}</div>
        <h3 className="finding-headline">{finding.headline}</h3>
        <p className="finding-body">{finding.body}</p>
      </article>
    ))}
  </section>
);
