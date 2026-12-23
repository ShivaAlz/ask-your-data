import type { ReactNode } from "react";
import { shareOfTopRegions } from "../data/aggregate";
import { REGIONS, type DashboardData, type Region, type Study } from "../data/types";

const MIN_STUDIES_TO_COMPARE = 4;
const CAUSES = ["Wider criteria", "More awareness", "Better screening", "Real change?"];

// Studies from one country and one year, where the highest value is the most times the lowest.
const widestSpread = (studies: Study[]) => {
  const groups = new Map<string, Study[]>();
  for (const study of studies) {
    const key = `${study.country} ${study.year_published}`;
    groups.set(key, [...(groups.get(key) ?? []), study]);
  }
  const spreadOf = (group: Study[]) => {
    const values = group.map((s) => s.prevalence_per_1000);
    return Math.max(...values) / Math.min(...values);
  };
  return [...groups.values()]
    .filter((group) => group.length >= MIN_STUDIES_TO_COMPARE)
    .sort((a, b) => spreadOf(b) - spreadOf(a))[0]
    .toSorted((a, b) => a.prevalence_per_1000 - b.prevalence_per_1000);
};

type LimitProps = { title: string; picture: ReactNode; children: ReactNode };

const Limit = ({ title, picture, children }: LimitProps) => (
  <li className="card limit">
    <div className="limit-picture">{picture}</div>
    <h3>{title}</h3>
    <p>{children}</p>
  </li>
);

const SpreadStrip = ({ studies }: { studies: Study[] }) => {
  const lowest = studies[0].prevalence_per_1000;
  const highest = studies[studies.length - 1].prevalence_per_1000;
  const max = Math.ceil(highest / 10) * 10;
  const positionOf = (value: number) => `${(value / max) * 100}%`;

  return (
    <div className="spread" aria-hidden="true">
      {studies.map((s) => (
        <span key={s.title} className="spread-dot" style={{ left: positionOf(s.prevalence_per_1000) }} />
      ))}
      <span className="spread-label" style={{ left: positionOf(lowest) }}>
        {lowest}
      </span>
      <span className="spread-label" style={{ left: positionOf(highest) }}>
        {highest}
      </span>
    </div>
  );
};

const Meter = ({ label, count, total }: { label: string; count: number; total: number }) => (
  <div className="meter">
    <span>{label}</span>
    <strong>
      {count} of {total}
    </strong>
    <div className="meter-track" aria-hidden="true">
      <div style={{ width: `${(count / total) * 100}%` }} />
    </div>
  </div>
);

// Always about all studies, whatever region is picked. Closed at first, the title and the line under it say what is inside.
export const Limits = ({ data }: { data: DashboardData }) => {
  const total = data.studies.length;
  const spread = widestSpread(data.studies);
  const topShare = shareOfTopRegions(data.studies);
  const studiesIn = (region: Region) => data.studies.filter((s) => s.region === region).length;
  const smallest = REGIONS.toSorted((a, b) => studiesIn(a) - studiesIn(b))[0];
  const withSampleSize = data.studies.filter((s) => s.sample_size != null).length;
  const withRatio = data.sexRatio.reduce((sum, row) => sum + row.studies_with_ratio, 0);

  return (
    <details className="limits">
      <summary>
        <div>
          <h2>What these numbers can't tell you</h2>
          <p className="panel-text">
            Four things to know before you quote them. They are about all {total} studies, whatever region you pick.
          </p>
        </div>
        <span className="ghost-button limits-toggle" />
      </summary>
      <ul className="limit-list">
        <Limit title="They are not national rates" picture={<SpreadStrip studies={spread} />}>
          {spread.length} studies from the {spread[0].country}, all published in {spread[0].year_published}, report{" "}
          {spread[0].prevalence_per_1000} to {spread[spread.length - 1].prevalence_per_1000} per 1,000. They
          differ in the ages they cover, the definition they use and how they find cases.
        </Limit>
        <Limit
          title={`${topShare}% come from two regions`}
          picture={
            <div className="share" aria-hidden="true">
              <div style={{ flexGrow: topShare }}>North America and Europe</div>
              <div style={{ flexGrow: 100 - topShare }}>Others</div>
            </div>
          }
        >
          {smallest} has only {studiesIn(smallest)} studies. Outside North America and Europe, a comparison between
          regions rests on few studies.
        </Limit>
        <Limit
          title="The rise mixes several things"
          picture={
            <div className="causes" aria-hidden="true">
              {CAUSES.map((cause) => (
                <span key={cause}>{cause}</span>
              ))}
            </div>
          }
        >
          More reported autism can come from any of these, or all of them together. This data can't tell how much each one
          adds.
        </Limit>
        <Limit
          title="Some studies leave things out"
          picture={
            <>
              <Meter label="Give a sample size" count={withSampleSize} total={total} />
              <Meter label="Give a boy to girl ratio" count={withRatio} total={total} />
            </>
          }
        >
          A chart that needs one of these skips the studies without it.
        </Limit>
      </ul>
      <p className="footnote">
        Data: CDC, Autism Prevalence Studies data table (data.cdc.gov, dataset 9mw4-6adp), public domain. Query results
        generated {new Date(data.generatedAt).toLocaleDateString("en-GB")}. The <a href="#/model">Model</a> page tests
        which study features explain the differences.
      </p>
    </details>
  );
};
