import type { ReactNode } from "react";

export type ExampleFrameProps = {
  readonly title: string;
  readonly description: string;
  readonly source: string;
  readonly children: ReactNode;
};

export function ExampleFrame({ title, description, source, children }: ExampleFrameProps) {
  return (
    <section className="example-frame" aria-labelledby="example-frame-title">
      <header className="example-frame-header">
        <div>
          <p className="example-kicker">Headless data grid · ecosystem example</p>
          <h2 id="example-frame-title">{title}</h2>
          <p className="example-description">{description}</p>
        </div>
        <code className="example-source">{source}</code>
      </header>
      <p className="example-edit-hint">
        Click a cell to select it. Press <kbd>Enter</kbd> or <kbd>F2</kbd>, start typing, or
        double-click to edit. <kbd>Enter</kbd> commits; <kbd>Esc</kbd> cancels.
      </p>
      <div className="example-frame-body">{children}</div>
    </section>
  );
}
