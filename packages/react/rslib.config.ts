import { defineConfig } from "@rslib/core";

export default defineConfig({
  lib: [
    {
      format: "esm",
      syntax: "es2022",
      dts: {
        bundle: true,
      },
    },
  ],
  source: {
    tsconfigPath: "./tsconfig.build.json",
  },
  tools: {
    swc: {
      jsc: {
        transform: {
          react: {
            runtime: "automatic",
            importSource: "react",
          },
        },
      },
    },
  },
  output: {
    target: "web",
    sourceMap: true,
    // React is a peer dependency and must never be bundled. The private core is
    // a devDependency, so Rslib's auto-externalization bundles it by default.
    externals: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
});
