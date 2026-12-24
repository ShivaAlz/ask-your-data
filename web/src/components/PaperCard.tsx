import { paperLink, paperTitle } from "../data/papers";
import type { Study } from "../data/types";
import { Icon } from "./Icon";

type PaperCardProps = { studies: Study[]; preview: Study | null; onClose: () => void };

const Paper = ({ study }: { study: Study }) => {
  const link = paperLink(study);
  const { ci_lower: lower, ci_upper: upper, prevalence_per_1000: value } = study;
  const range = lower != null && upper != null ? `${lower} to ${upper}` : null;
  // True for four studies, which are shown as the CDC table has them.
  const isRangeOff = lower != null && upper != null && (value < lower || value > upper);
  const sample = study.sample_size == null ? "" : `, ${study.sample_size.toLocaleString("en-US")} people studied`;

  return (
    <article className="paper">
      <h3>{paperTitle(study)}</h3>
      <p>
        {study.author} · {study.year_published} · {study.country}
      </p>
      <p>
        <strong>{value} per 1,000</strong>
        {range && !isRangeOff && ` (confidence interval ${range})`}
        {sample}
      </p>
      {isRangeOff && <p>The CDC table gives an interval of {range}, which does not fit this value. Check the paper.</p>}
      {link ? (
        <a href={link} target="_blank" rel="noreferrer">
          Open the paper <Icon name="external" />
          <span className="visually-hidden"> (new tab)</span>
        </a>
      ) : (
        <p>The CDC table has no link for this paper.</p>
      )}
    </article>
  );
};

// The paper behind the dot someone clicked. Without one it says that the dots can be clicked, in the same space,
// so the page does not jump.
export const PaperCard = ({ studies, preview, onClose }: PaperCardProps) => (
  <div className={studies.length > 0 ? "paper-card" : "paper-card is-empty"} role="status">
    {studies.length === 0 && preview ? (
      // Hidden from screen readers, which already read the study out from the chart.
      <p aria-hidden="true">
        <strong>
          {preview.author} ({preview.year_published})
        </strong>
        , {preview.country}, {preview.prevalence_per_1000} per 1,000. <kbd>←</kbd> <kbd>→</kbd> to move, <kbd>Enter</kbd> for the paper.
      </p>
    ) : studies.length === 0 ? (
      <p>
        <Icon name="pointer" /> The paper you click shows up here.
      </p>
    ) : (
      <>
        <div className="paper-list">
          {studies.map((study) => (
            <Paper key={study.title + study.country} study={study} />
          ))}
        </div>
        <button type="button" className="ghost-button" onClick={onClose}>
          Close
        </button>
      </>
    )}
  </div>
);
