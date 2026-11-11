import { GridDemo } from "./features/grid-demo/grid-demo";
import { EcosystemExamples } from "@/examples";
import { ComponentsGridDemo } from "./features/grid-demo/components-grid-demo";
import { ExcelGridDemo } from "./features/grid-demo/excel-grid-demo";
import { PolishedGridDemo } from "./features/grid-demo/polished-grid-demo";
import { VirtualizedGridDemo } from "./features/grid-demo/virtualized-grid-demo";
import { SimpleGridDemo } from "./features/simple-grid/simple-grid-example";
import { SimpleGridEditorsDemo } from "./features/simple-grid/simple-grid-editors-example";
import { SimpleGridFeaturesDemo } from "./features/simple-grid/simple-grid-features-example";
import { SimpleGridCustomizationDemo } from "./features/simple-grid/simple-grid-customization-example";

export function App() {
  return (
    <main className="shell">
      <header className="hero">
        <p className="eyebrow">Headless data grid</p>
        <h1>Zealakit Data Grid</h1>
        <p className="lede">
          Zealakit Data Grid pairs a framework-agnostic core with a thin React adapter. The
          playground renders its own table and supplies its own editor, styles, and data.
        </p>
      </header>

      <EcosystemExamples />

      <SimpleGridDemo />
      <SimpleGridEditorsDemo />
      <SimpleGridFeaturesDemo />
      <SimpleGridCustomizationDemo />
      <GridDemo />
      <ComponentsGridDemo />
      <ExcelGridDemo />
      <PolishedGridDemo />
      <VirtualizedGridDemo />

      <section className="a11y-notes" aria-labelledby="a11y-heading">
        <h2 id="a11y-heading">Accessibility notes</h2>
        <p>
          All demos expose a labeled ARIA grid, column headers, row and column positions, roving
          focus, and a programmatic container focus fallback. The active cell is the only page tab
          stop; the grid container is not a tab stop.
        </p>
        <ul>
          <li>
            Inspect the grids in browser DevTools under Elements → Accessibility, or with a screen
            reader’s virtual cursor.
          </li>
          <li>
            The edit input is labeled “Edit cell”; validation errors set
            <code>aria-invalid</code> and are associated through
            <code>aria-describedby</code>.
          </li>
          <li>
            The virtualized demo keeps active-cell state while rows unmount and restores editor
            focus when the edited cell returns.
          </li>
        </ul>
      </section>

      <footer className="footer">
        <p>
          The adapter is headless: no built-in table, editor library, virtualization engine, or
          styling.
        </p>
      </footer>
    </main>
  );
}
