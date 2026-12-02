import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Minimal Vite app that only serves the React render benchmark page. */
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: "@zealakit/datagrid-react",
        replacement: fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url)),
      },
      {
        find: /^@zealakit\/datagrid-core\/(.+)$/,
        replacement: `${fileURLToPath(new URL("../../packages/core/src", import.meta.url))}/$1/index.ts`,
      },
      {
        find: /^@zealakit\/datagrid-core$/,
        replacement: fileURLToPath(new URL("../../packages/core/src/index.ts", import.meta.url)),
      },
      {
        find: /^@zealakit\/datagrid-dom\/(.+)$/,
        replacement: `${fileURLToPath(new URL("../../packages/dom/src", import.meta.url))}/$1.ts`,
      },
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 4174,
  },
});
