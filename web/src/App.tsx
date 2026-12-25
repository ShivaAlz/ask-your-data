import { lazy, useEffect, useState } from "react";
import { LazyPart } from "./components/LazyPart";
import { SpectrumMark } from "./components/SpectrumMark";

// Hash routing (#/, #/model and #/ask) so the app works on GitHub Pages without server rewrites.
type Page = "dashboard" | "model" | "ask";

const pageFromHash = (): Page => {
  if (window.location.hash === "#/ask") return "ask";
  if (window.location.hash === "#/model") return "model";
  return "dashboard";
};

// Each page is its own file, so a visitor only downloads the one they open.
const PAGES = {
  dashboard: lazy(() => import("./pages/DashboardPage").then((file) => ({ default: file.DashboardPage }))),
  model: lazy(() => import("./pages/ModelPage").then((file) => ({ default: file.ModelPage }))),
  ask: lazy(() => import("./pages/AskPage").then((file) => ({ default: file.AskPage }))),
};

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

  const Current = PAGES[page];

  return (
    <div className="app" data-page={page}>
      <header className="app-header">
        <div>
          <h1>
            <SpectrumMark />
            Autism Prevalence Explorer
          </h1>
          <p className="subtitle">What published studies report, 1966–2022. Data: CDC.</p>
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
      <main>
        <LazyPart key={page} waiting={<p className="status page-loading">Loading…</p>}>
          <Current />
        </LazyPart>
      </main>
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
