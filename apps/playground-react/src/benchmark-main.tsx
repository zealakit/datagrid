import { createRoot } from "react-dom/client";
import { BenchmarkPage } from "./app/features/benchmark/benchmark-page";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing #root element");
}

createRoot(rootElement).render(<BenchmarkPage />);
