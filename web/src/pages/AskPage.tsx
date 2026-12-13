const EXAMPLE_QUESTIONS = [
  "Which countries have the most studies?",
  "How did average prevalence change per decade in Europe?",
  "Do larger studies report lower prevalence?",
  "What is the male to female ratio in studies from Asia?",
];

// Placeholder until the Lambda + Bedrock backend exists (round 4 in PLAN.md).
export const AskPage = () => (
  <section className="card ask-placeholder">
    <h2>Ask a question about the data</h2>
    <p className="subtitle">
      Coming soon: type a question in plain English, Claude on Amazon Bedrock writes the SQL, Athena runs it, and the
      answer appears here as a chart with the SQL underneath.
    </p>
    <h3>Questions it should handle</h3>
    <ul>
      {EXAMPLE_QUESTIONS.map((question) => (
        <li key={question}>{question}</li>
      ))}
    </ul>
  </section>
);
