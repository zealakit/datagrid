import { useState } from "react";
import { CustomGridExample } from "@/app/features/custom-grid/custom-grid-example";
import { PrebuiltDataGridExample } from "@/app/features/prebuilt-grid/prebuilt-grid-example";
import { ExcelExample } from "./excel/excel-example";

const examples = [
  {
    id: "prebuilt",
    label: "Prebuilt DataGrid",
    description:
      "A full-featured grid using ready-to-use components. Recommended for most applications.",
    component: PrebuiltDataGridExample,
  },
  {
    id: "custom",
    label: "Custom Grid",
    description:
      "Build a lightweight or specialized grid with composable Base Components and Hooks & Functions.",
    component: CustomGridExample,
  },
  {
    id: "excel",
    label: "Excel",
    description: "A focused spreadsheet-style sheet for comparison with the two API approaches.",
    component: ExcelExample,
  },
] as const;

type ExampleId = (typeof examples)[number]["id"];

/** The featured example is also the default tab. */
const FEATURED_EXAMPLE_ID: ExampleId = "prebuilt";

export function EcosystemExamples() {
  const [activeId, setActiveId] = useState<ExampleId>(FEATURED_EXAMPLE_ID);
  const active = examples.find((example) => example.id === activeId) ?? examples[0];
  const ActiveExample = active.component;

  return (
    <section className="ecosystem-examples" aria-labelledby="ecosystem-heading">
      <div className="examples-heading">
        <div>
          <p className="eyebrow">Three levels of one API</p>
          <h2 id="ecosystem-heading">Examples</h2>
        </div>
        <p className="hint">
          Start with the Prebuilt DataGrid. Move to a Custom Grid only when you need your own
          composition and interaction experience.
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
              title={example.description}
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
              {isFeatured ? <span className="example-tab-badge">Recommended</span> : null}
            </button>
          );
        })}
      </div>

      <p className="example-active-description">{active.description}</p>

      <div id="ecosystem-example-panel" role="tabpanel">
        <ActiveExample />
      </div>
    </section>
  );
}
