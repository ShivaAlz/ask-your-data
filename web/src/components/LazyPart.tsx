import { Component, Suspense, type ReactNode } from "react";

type LazyPartProps = { waiting: ReactNode; children: ReactNode };

// For parts that load on their own. Shows `waiting` until the part is there. If it cannot load, for example because
// the connection dropped, only this part shows a message and the rest of the page keeps working.
export class LazyPart extends Component<LazyPartProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="status error" role="alert">
          This part did not load.{" "}
          <button type="button" className="ghost-button" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </p>
      );
    }
    return <Suspense fallback={this.props.waiting}>{this.props.children}</Suspense>;
  }
}
