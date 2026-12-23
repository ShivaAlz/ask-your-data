import { useEffect, useRef, useState, type FormEvent } from "react";
import { ask, AskError, type Answer } from "../ask/api";
import { AnswerCard } from "../ask/AnswerCard";
import exampleAnswer from "../ask/exampleAnswer.json";

const EXAMPLE_QUESTIONS = [
  "Why did reported autism numbers rise so fast?",
  "Do small studies find more autism than big ones?",
  "Is the gap between boys and girls getting smaller?",
  "Which country reports the highest prevalence?",
];

const MAX_LENGTH = 300;

// A real answer from the live agent, saved on 23 December 2026, so visitors see what they get before asking.
const EXAMPLE = exampleAnswer as Answer;

// Shown while waiting, so the 5–20 seconds read as work being done.
const STEPS = ["Claude is planning…", "Testing queries and reading the studies…", "Writing the answer…"];

const useStepText = (active: boolean) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!active) return;
    setStep(0);
    const timers = [setTimeout(() => setStep(1), 3000), setTimeout(() => setStep(2), 9000)];
    return () => timers.forEach(clearTimeout);
  }, [active]);
  return STEPS[step];
};

export const AskPage = () => {
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const controller = useRef<AbortController | null>(null);
  const stepText = useStepText(loading);

  useEffect(() => () => controller.current?.abort(), []);

  const submit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setQuestion(trimmed);
    setLoading(true);
    setError(null);
    const current = new AbortController();
    controller.current = current;
    try {
      const answer = await ask(trimmed, current.signal);
      setAnswers((previous) => [answer, ...previous]);
      setRemaining(answer.remaining);
    } catch (caught) {
      if (current.signal.aborted) return;
      setError(caught instanceof AskError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(question);
  };

  return (
    <div className="ask-page">
      <section className="hero ask-hero">
        <div className="hero-text">
          <p className="kicker">Ask your data</p>
          <h2 className="hero-headline">How common is autism, and why do studies disagree?</h2>
          <p className="hero-body">
            Ask in plain English. Claude looks through 207 published studies and answers with a chart, the SQL behind it
            and, for "why" questions, the studies it used.
          </p>
          <form className="ask-form" onSubmit={onSubmit}>
            <label htmlFor="question" className="visually-hidden">
              Your question
            </label>
            <input
              id="question"
              type="text"
              value={question}
              maxLength={MAX_LENGTH}
              placeholder="e.g. Which region has the highest average prevalence?"
              onChange={(event) => setQuestion(event.target.value)}
              disabled={loading}
              autoComplete="off"
            />
            <button type="submit" className="ask-button" disabled={loading || !question.trim()}>
              {loading ? "Asking…" : "Ask"}
            </button>
          </form>
          <div className="filters" role="group" aria-label="Example questions">
            <span className="filters-label">Try</span>
            {EXAMPLE_QUESTIONS.map((example) => (
              <button key={example} type="button" className="chip" disabled={loading} onClick={() => void submit(example)}>
                {example}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div aria-live="polite">
        {loading && (
          <section className="card answer-card answer-loading">
            <p className="answer-question">{question}</p>
            <p className="subtitle">{stepText}</p>
            <div className="loading-bar" />
          </section>
        )}
        {error && <p className="status error">{error}</p>}
      </div>

      {answers.length === 0 && !loading && (
        <section className="example" aria-labelledby="example-title">
          <div className="section-head">
            <h2 id="example-title">What an answer looks like</h2>
            <p>A real answer, saved earlier. Ask your own question above and it replaces this one.</p>
          </div>
          <AnswerCard answer={EXAMPLE} />
        </section>
      )}

      <div className="answers">
        {answers.map((answer, index) => (
          <AnswerCard key={answers.length - index} answer={answer} />
        ))}
      </div>

      <p className="footnote">
        Claude can only read one table, with at most four queries per question. The demo allows a limited number of questions per day
        {remaining !== null ? ` (${remaining} left today)` : ""}. Claude can misread a question, so check the SQL.
        Built with Claude on Amazon Bedrock and Amazon Athena.
      </p>
    </div>
  );
};
