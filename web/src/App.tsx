import { useEffect, useState } from "react";
import { SpectrumMark } from "./components/SpectrumMark";
import { AskPage } from "./pages/AskPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ModelPage } from "./pages/ModelPage";

// Hash routing (#/, #/model and #/ask) so the app works on GitHub Pages without server rewrites.
type Page = "dashboard" | "model" | "ask";

const pageFromHash = (): Page => {
  if (window.location.hash === "#/ask") return "ask";
  if (window.location.hash === "#/model") return "model";
  return "dashboard";
};

const PAGES = { dashboard: DashboardPage, model: ModelPage, ask: AskPage };

export const App = () => {
  const [page, setPage] = useState<Page>(pageFromHash);

  useEffect(() => {
    const onHashChange = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>
            <SpectrumMark />
            Autism Prevalence Explorer
          </h1>
          <p className="subtitle">How common is autism? What 207 published studies report, 1966–2022. Data: CDC.</p>
        </div>
        <nav>
          <a href="#/" aria-current={page === "dashboard" ? "page" : undefined}>
            Dashboard
          </a>
          <a href="#/model" aria-current={page === "model" ? "page" : undefined}>
            Model
          </a>
          <a href="#/ask" aria-current={page === "ask" ? "page" : undefined}>
            Ask
          </a>
        </nav>
      </header>
      <main>{(() => { const Current = PAGES[page]; return <Current />; })()}</main>
      <footer className="app-footer">
        <p>
          Built by Shiva Alemzadeh, Ph.D., software engineer in Vienna.
        </p>
        <nav aria-label="About the author">
          <a href="https://shivaalz.github.io/">About me</a>
          <a href="https://www.linkedin.com/in/shiva-alemzadeh-97149813a/">LinkedIn</a>
          <a href="https://github.com/ShivaAlz">GitHub</a>
          <a href="https://github.com/ShivaAlz/ask-your-data">Source code</a>
        </nav>
        <p className="app-footer-note">
          Data: <a href="https://data.cdc.gov/d/9mw4-6adp">CDC Autism Prevalence Studies</a>, public domain. For exploring
          research, not medical advice.
        </p>
      </footer>
    </div>
  );
};
