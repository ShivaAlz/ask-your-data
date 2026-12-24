import type { ReactNode } from "react";

type FoldoutProps = { title: string; text: ReactNode; children: ReactNode };

// A grey section that starts closed. The title and the line under it say what is inside.
export const Foldout = ({ title, text, children }: FoldoutProps) => (
  <details className="foldout">
    <summary>
      <div>
        <h2>{title}</h2>
        <p className="panel-text">{text}</p>
      </div>
      <span className="ghost-button foldout-toggle" />
    </summary>
    {children}
  </details>
);
