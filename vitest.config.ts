import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/src/**/*.test.{ts,tsx}", "apps/playground-react/src/**/*.test.{ts,tsx}"],
    environment: "node",
    passWithNoTests: false,
  },
});
