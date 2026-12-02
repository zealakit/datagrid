import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { BenchmarkFormShowcase } from "./benchmark-form-showcase.js";
import { HeadlessShowcase } from "./headless-showcase.js";
import { PrebuiltShowcase } from "./prebuilt-showcase.js";

type ShowcaseMode = "prebuilt" | "headless" | "benchmark";

function App() {
  const [mode, setMode] = useState<ShowcaseMode>("prebuilt");

  return (
    <main className="showcase-shell">
      <header className="showcase-header">
        <div>
          <h1 className="showcase-title">Zealakit Data Grid — React Showcase</h1>
          <p className="showcase-subtitle">
            Headless spreadsheet grid with stable cell identity, explicit editing, clipboard,
            undo/redo, and modular row pipelines.
          </p>
        </div>

        <div className="showcase-tabs" role="tablist" aria-label="API Layer Showcase">
          <button
            type="button"
            role="tab"
            className="showcase-tab"
            aria-selected={mode === "prebuilt"}
            onClick={() => setMode("prebuilt")}
          >
            Prebuilt &lt;DataGrid&gt;
          </button>
          <button
            type="button"
            role="tab"
            className="showcase-tab"
            aria-selected={mode === "headless"}
            onClick={() => setMode("headless")}
          >
            Base &lt;Grid*&gt; + Hooks
          </button>
          <button
            type="button"
            role="tab"
            className="showcase-tab"
            aria-selected={mode === "benchmark"}
            onClick={() => setMode("benchmark")}
          >
            Benchmark &amp; Zod Form (1k+)
          </button>
        </div>
      </header>

      {mode === "prebuilt" ? (
        <PrebuiltShowcase />
      ) : mode === "headless" ? (
        <HeadlessShowcase />
      ) : (
        <BenchmarkFormShowcase />
      )}

      <footer className="showcase-card">
        <ul className="showcase-hints">
          <li>
            <strong>Navigate:</strong> Arrow keys, <code>Home</code>/<code>End</code>,{" "}
            <code>PageUp</code>/<code>PageDown</code>, <code>Shift+Arrow</code> for ranges.
          </li>
          <li>
            <strong>Edit &amp; IME:</strong> Press <code>Enter</code>, <code>F2</code>, or type
            directly (IME/Vietnamese Telex composition safe); <code>Escape</code> cancels.
          </li>
          <li>
            <strong>Clipboard &amp; History:</strong> <code>Ctrl/Cmd+C</code>,{" "}
            <code>Ctrl/Cmd+X</code>, <code>Ctrl/Cmd+V</code> (TSV/HTML), <code>Ctrl/Cmd+Z</code> /{" "}
            <code>Ctrl/Cmd+Y</code>.
          </li>
        </ul>
      </footer>
    </main>
  );
}

const mount = document.getElementById("root");
if (mount) createRoot(mount).render(<App />);
