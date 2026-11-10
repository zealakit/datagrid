import { useState } from "react";
import { AdvancedGridExample } from "@/app/features/advanced-grid/advanced-grid-example";
import { ExcelExample } from "./excel/excel-example";

const examples = [
  { id: "advanced", label: "Advanced Data Grid", component: AdvancedGridExample },
  { id: "excel", label: "Excel", component: ExcelExample },
] as const;

type ExampleId = (typeof examples)[number]["id"];

/** The featured example is also the default tab. */
const FEATURED_EXAMPLE_ID: ExampleId = "advanced";

export function EcosystemExamples() {
  const [activeId, setActiveId] = useState<ExampleId>(FEATURED_EXAMPLE_ID);
  const active = examples.find((example) => example.id === activeId) ?? examples[0];
  const ActiveExample = active.component;

  return (
    <section className="ecosystem-examples" aria-labelledby="ecosystem-heading">
      <div className="examples-heading">
        <div>
          <p className="eyebrow">Feature showcase and public API integration</p>
          <h2 id="ecosystem-heading">Examples</h2>
        </div>
        <p className="hint">
          The featured Advanced Data Grid mixes Ant Design, shadcn/ui, and Material UI editors in
          one headless grid. The Excel sheet remains as a focused spreadsheet comparison.
        </p>
      </div>

      <div className="example-tabs" role="tablist" aria-label="Examples">
        {examples.map((example) => {
          const isActive = example.id === activeId;
          const isFeatured = example.id === FEATURED_EXAMPLE_ID;

          return (
            <button
              key={example.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="ecosystem-example-panel"
              className={[
                "example-tab",
                isActive ? "is-active" : "",
                isFeatured ? "is-featured" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setActiveId(example.id)}
            >
              {example.label}
              {isFeatured ? <span className="example-tab-badge">Featured</span> : null}
            </button>
          );
        })}
      </div>

      <div id="ecosystem-example-panel" role="tabpanel">
        <ActiveExample />
      </div>
    </section>
  );
}
