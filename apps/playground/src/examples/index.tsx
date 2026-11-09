import { useState } from "react";
import { BasicExample } from "./basic/basic-example";
import { ShadcnExample } from "./shadcn/shadcn-example";
import { AntdExample } from "./antd/antd-example";
import { MuiExample } from "./mui/mui-example";
import { ReactHookFormZodExample } from "./react-hook-form-zod/react-hook-form-zod-example";
import { ExcelExample } from "./excel/excel-example";

const examples = [
  { id: "basic", label: "Basic", component: BasicExample },
  { id: "shadcn", label: "shadcn/ui", component: ShadcnExample },
  { id: "antd", label: "Ant Design", component: AntdExample },
  { id: "mui", label: "Material UI", component: MuiExample },
  { id: "rhf", label: "RHF + Zod", component: ReactHookFormZodExample },
  { id: "excel", label: "Excel", component: ExcelExample },
] as const;

type ExampleId = (typeof examples)[number]["id"];

export function EcosystemExamples() {
  const [activeId, setActiveId] = useState<ExampleId>("basic");
  const active = examples.find((example) => example.id === activeId) ?? examples[0];
  const ActiveExample = active.component;

  return (
    <section className="ecosystem-examples" aria-labelledby="ecosystem-heading">
      <div className="examples-heading">
        <div>
          <p className="eyebrow">Public API integrations</p>
          <h2 id="ecosystem-heading">React UI ecosystem examples</h2>
        </div>
        <p className="hint">
          Each tab is an independent app-owned example. UI libraries and form tooling live only in
          this playground, never in the published adapter.
        </p>
      </div>

      <div className="example-tabs" role="tablist" aria-label="Ecosystem examples">
        {examples.map((example) => (
          <button
            key={example.id}
            type="button"
            role="tab"
            aria-selected={example.id === activeId}
            aria-controls="ecosystem-example-panel"
            className={example.id === activeId ? "example-tab is-active" : "example-tab"}
            onClick={() => setActiveId(example.id)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <div id="ecosystem-example-panel" role="tabpanel">
        <ActiveExample />
      </div>
    </section>
  );
}
