const REPO = "https://github.com/ShivaAlz/ask-your-data/blob/main/analysis";
const PARTS = [1, 2, 3, 4, 5];

export const MethodSteps = ({ studies, cv }: { studies: number; cv: string }) => (
  <section className="card method">
    <h2>How I built it</h2>
    <ol className="method-steps">
      <li>
        <p className="kicker">1. Collect</p>
        <div className="finding-value">{studies}</div>
        <h3 className="finding-headline">studies, one per row</h3>
        <p className="finding-body">Every CDC study that says how many people it looked at. The others are left out.</p>
      </li>
      <li>
        <p className="kicker">2. Learn</p>
        <div className="finding-value">7</div>
        <h3 className="finding-headline">facts about each study</h3>
        <p className="finding-body">
          Year, size, region, diagnostic criterion, how cases were found, youngest and oldest age. It learns the log of
          the result, since results run from 0.08 to 44 per 1,000.
        </p>
      </li>
      <li>
        <p className="kicker">3. Test</p>
        <div className="fold-strip" aria-hidden="true">
          {PARTS.map((part) => (
            <span key={part} className={part === 4 ? "is-hidden" : undefined}>
              {part === 4 ? "?" : ""}
            </span>
          ))}
        </div>
        <h3 className="finding-headline">Hide one part, guess it from the rest</h3>
        <p className="finding-body">
          I split the studies into 5 parts. Each part gets its turn to be hidden, so the scores come from studies the
          model did not see. In technical terms: {cv}.
        </p>
      </li>
    </ol>

    <h3 className="method-title">Read it with care</h3>
    <dl className="method-cautions">
      <div>
        <dt>Less reported is not less autism</dt>
        <dd>The model sees what studies report, not how many children are autistic.</dd>
      </div>
      <div>
        <dt>Year and criterion move together</dt>
        <dd>The definition of autism changed over the years, so the model can't tell the two apart.</dd>
      </div>
      <div>
        <dt>Some groups are tiny</dt>
        <dd>Africa has 3 studies. The less or more bars come from one fit on all {studies}, and thin lines show the doubt.</dd>
      </div>
    </dl>

    <p className="method-code">
      Built with scikit-learn and statsmodels. See the code: <a href={`${REPO}/prepare_features.py`}>prepare_features.py</a>{" "}
      sorts the free text into groups, <a href={`${REPO}/model.py`}>model.py</a> fits the models.
    </p>
  </section>
);
