import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import "@/styles/tailwind.css";
import "@/styles/global.css";
import "@/styles/custom-grid.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Missing #root element");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
