import { lazy, useState } from "react";
import { LazyPart } from "../components/LazyPart";
import { canDraw, chartHeight, formatCell, labelOf } from "./answerData";
import type { Answer, Source, Step } from "./api";

const AnswerChart = lazy(() => import("./AnswerChart").then((file) => ({ default: file.AnswerChart })));

type Answered = Extract<Answer, { status: "answered" }>;

const AnswerNumber = ({ answer }: { answer: Answered }) => {
  const column = answer.chart.y ?? "";
  return (
    <div className="answer-number">
      <span className="stat-value">{formatCell(answer.rows[0][column], column)}</span>
      <span className="stat-label">{labelOf(column)}</span>
    </div>
  );
};

const AnswerTable = ({ answer }: { answer: Answered }) => (
  <div className="table-wrap">
    <table>
      <thead>
        <tr>
          {answer.columns.map((column) => (
            <th key={column} className={typeof answer.rows[0]?.[column] === "number" ? "numeric" : undefined}>
              {labelOf(column)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {answer.rows.map((row, index) => (
          <tr key={index}>
            {answer.columns.map((column) => (
              <td key={column} className={typeof row[column] === "number" ? "numeric" : undefined}>
                {column === "publication_link" && typeof row[column] === "string" ? (
                  <a href={row[column]} target="_blank" rel="noreferrer">
                    link
                  </a>
                ) : (
                  formatCell(row[column], column)
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const SqlBlock = ({ sql }: { sql: string }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="sql-block">
      <div className="sql-header">
        <span>SQL that ran on Athena</span>
        <button type="button" className="ghost-button" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{sql}</code>
      </pre>
    </div>
  );
};

const Sources = ({ sources }: { sources: Source[] }) => (
  <div className="answer-sources">
    <h3>From the studies</h3>
    <ul>
      {sources.map((source) => (
        <li key={`${source.author}-${source.year_published}`}>
          <span className="source-cite">
            {source.author} ({source.year_published})
          </span>{" "}
          {source.pmid ? (
            <a href={`https://pubmed.ncbi.nlm.nih.gov/${source.pmid}/`} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          ) : (
            source.title
          )}
        </li>
      ))}
    </ul>
  </div>
);

const stepLabel = (step: Step): string => {
  if (step.kind === "search") return `Searched the study abstracts for "${step.query}" (${step.hits} found)`;
  if (step.ok) return `Tested a query (${step.rows} ${step.rows === 1 ? "row" : "rows"})`;
  return `A query failed, so Claude fixed it: ${step.error}`;
};

// Closed by default: the answer comes first, the agent's work is there for anyone curious.
const Steps = ({ steps }: { steps: Step[] }) => (
  <details className="answer-steps">
    <summary>
      How Claude got here: {steps.length} {steps.length === 1 ? "step" : "steps"} before answering
    </summary>
    <ol>
      {steps.map((step, index) => (
        <li key={index} className={step.kind === "sql" && !step.ok ? "step-failed" : undefined}>
          {stepLabel(step)}
          {step.kind === "sql" && (
            <pre>
              <code>{step.sql}</code>
            </pre>
          )}
        </li>
      ))}
    </ol>
  </details>
);

export const AnswerCard = ({ answer }: { answer: Answer }) => {
  const drawable = answer.status === "answered" && canDraw(answer.chart, answer.rows);
  const [showTable, setShowTable] = useState(false);

  if (answer.status === "not_answerable") {
    return (
      <section className="card answer-card">
        <p className="answer-question">{answer.question}</p>
        <h2>This data can't answer that</h2>
        <p className="subtitle">{answer.explanation}</p>
        {answer.steps && answer.steps.length > 0 && <Steps steps={answer.steps} />}
      </section>
    );
  }

  return (
    <section className="card answer-card">
      <p className="answer-question">{answer.question}</p>
      <header className="card-header">
        <div>
          <h2>{answer.chart.title}</h2>
          <p className="subtitle">{answer.explanation}</p>
        </div>
        {drawable && (
          <button type="button" className="ghost-button" onClick={() => setShowTable((value) => !value)}>
            {showTable ? "Chart" : "Table"}
          </button>
        )}
      </header>
      {answer.rows.length === 0 ? (
        <p className="empty">The query ran but found no matching studies.</p>
      ) : drawable && !showTable ? (
        <div className="chart">
          {answer.chart.type === "number" ? (
            <AnswerNumber answer={answer} />
          ) : (
            <LazyPart waiting={<div style={{ height: chartHeight(answer.chart, answer.rows) }} />}>
              <AnswerChart chart={answer.chart} rows={answer.rows} columns={answer.columns} />
            </LazyPart>
          )}
        </div>
      ) : (
        <AnswerTable answer={answer} />
      )}
      <p className="answer-meta">
        {answer.rows.length} {answer.rows.length === 1 ? "row" : "rows"}
      </p>
      {answer.sources && answer.sources.length > 0 && <Sources sources={answer.sources} />}
      <SqlBlock sql={answer.sql} />
      {answer.steps && answer.steps.length > 0 && <Steps steps={answer.steps} />}
    </section>
  );
};
