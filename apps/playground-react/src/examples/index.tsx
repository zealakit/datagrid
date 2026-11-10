import { useState } from "react";
import { AdvancedGridExample } from "@/app/features/advanced-grid/advanced-grid-example";
import { BasicExample } from "./basic/basic-example";
import { ShadcnExample } from "./shadcn/shadcn-example";
import { AntdExample } from "./antd/antd-example";
import { MuiExample } from "./mui/mui-example";
import { ReactHookFormZodExample } from "./react-hook-form-zod/react-hook-form-zod-example";
import { ExcelExample } from "./excel/excel-example";
import { ResizeExample } from "./resize/resize-example";
import { HeadersExample } from "./headers/headers-example";

const examples = [
  { id: "advanced", label: "Advanced Data Grid", component: AdvancedGridExample },
  { id: "basic", label: "Basic", component: BasicExample },
  { id: "shadcn", label: "shadcn/ui", component: ShadcnExample },
  { id: "antd", label: "Ant Design", component: AntdExample },
  { id: "mui", label: "Material UI", component: MuiExample },
  { id: "rhf", label: "RHF + Zod", component: ReactHookFormZodExample },
  { id: "excel", label: "Excel", component: ExcelExample },
  { id: "resize", label: "Resize", component: ResizeExample },
  { id: "headers", label: "Headers", component: HeadersExample },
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
          <p className="eyebrow">Feature showcase and public API integrations</p>
          <h2 id="ecosystem-heading">Examples</h2>
        </div>
        <p className="hint">
          Start with the featured Advanced Data Grid, then compare the same public API across UI
          libraries. Every example is app-owned; library and form tooling live only in this
          playground, never in the published adapter.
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
