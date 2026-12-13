import { useEffect, useState } from "react";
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
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Ask your data</h1>
          <p className="subtitle">207 published autism prevalence studies, 1966–2022</p>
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
    </div>
  );
};
