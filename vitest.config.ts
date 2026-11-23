import { defineConfig } from "vitest/config";

export default defineConfig({
  // Svelte ships separate client and server runtimes; its reactivity needs the client build in jsdom.
  resolve: { conditions: ["browser"] },
  test: {
    include: ["packages/*/tests/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "packages/react/tests/browser/**"],
    environment: "node",
    passWithNoTests: false,
    coverage: {
      provider: "v8",
      include: [
        "packages/core/src/**",
        "packages/dom/src/**",
        "packages/react/src/**",
        "packages/vue/src/**",
        "packages/svelte/src/**",
      ],
      exclude: ["**/index.ts", "**/types.ts", "**/types/**", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary"],
      // Floors set to the measured numbers when this landed. Raise them toward the targets
      // (core lines 95 / branches 90, React lines 90) as coverage improves; never lower them.
      thresholds: {
        "packages/core/src/**": { lines: 93, branches: 88, functions: 99 },
        "packages/dom/src/**": { lines: 89, branches: 83, functions: 91 },
        "packages/react/src/**": { lines: 86, branches: 77, functions: 91 },
        "packages/vue/src/**": { lines: 90, branches: 75, functions: 85 },
        "packages/svelte/src/**": { lines: 82, branches: 68, functions: 70 },
      },
    },
  },
});
