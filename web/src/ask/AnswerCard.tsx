import { useState } from "react";
import type { Answer } from "./api";
import { AnswerChart, canDraw, formatCell, labelOf } from "./AnswerChart";

type Answered = Extract<Answer, { status: "answered" }>;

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
                  formatCell(row[column])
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

export const AnswerCard = ({ answer }: { answer: Answer }) => {
  const drawable = answer.status === "answered" && canDraw(answer.chart, answer.rows);
  const [showTable, setShowTable] = useState(false);

  if (answer.status === "not_answerable") {
    return (
      <section className="card answer-card">
        <p className="answer-question">{answer.question}</p>
        <h2>This data can't answer that</h2>
        <p className="subtitle">{answer.explanation}</p>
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
          <AnswerChart chart={answer.chart} rows={answer.rows} columns={answer.columns} />
        </div>
      ) : (
        <AnswerTable answer={answer} />
      )}
      <p className="answer-meta">
        {answer.rows.length} {answer.rows.length === 1 ? "row" : "rows"}
      </p>
      <SqlBlock sql={answer.sql} />
    </section>
  );
};
