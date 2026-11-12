import { fileURLToPath, URL } from "node:url";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://zealakit.github.io/datagrid",
  redirects: {
    "/guides/hooks-and-functions": "/guides/hooks-and-functions/react/",
    "/guides/examples": "/guides/examples/react/",
  },
  integrations: [
    react(),
    starlight({
      title: "Zealakit Data Grid",
      description:
        "Headless-first data grid for spreadsheet-like selection, editing, clipboard, and undo/redo.",
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/zealakit/datagrid",
        },
      ],
      editLink: {
        baseUrl: "https://github.com/zealakit/datagrid/edit/main/apps/docs/",
      },
      customCss: [
        "./src/styles/custom.css",
        "./src/examples/react/uc-full-featured/full-featured-grid.css",
      ],
      sidebar: [
        {
          label: "Start",
          items: [
            { label: "Introduction", slug: "index" },
            { label: "Getting started", slug: "getting-started" },
          ],
        },
        {
          label: "Guides",
          items: [
            { label: "Prebuilt Components", slug: "guides/prebuilt-components" },
            { label: "Base Components", slug: "guides/base-components" },
            {
              label: "Hooks & Functions",
              items: [
                { label: "React", slug: "guides/hooks-and-functions/react" },
                { label: "Vue", slug: "guides/hooks-and-functions/vue" },
                { label: "Svelte", slug: "guides/hooks-and-functions/svelte" },
              ],
            },
            {
              label: "Examples",
              items: [
                { label: "React", slug: "guides/examples/react" },
                { label: "Vue", slug: "guides/examples/vue" },
                { label: "Svelte", slug: "guides/examples/svelte" },
              ],
            },
          ],
        },
        {
          label: "Reference",
          items: [{ label: "API Reference", slug: "reference/api-reference" }],
        },
      ],
    }),
    mdx(),
  ],
  vite: {
    resolve: {
      // Resolve the workspace adapter from source, matching the playground.
      // This keeps docs builds independent of a prior package build and avoids
      // relying on unpublished package paths.
      alias: [
        {
          find: /^@zealakit\/datagrid-react$/,
          replacement: fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url)),
        },
        {
          find: /^@zealakit\/datagrid-core$/,
          replacement: fileURLToPath(new URL("../../packages/core/src/index.ts", import.meta.url)),
        },
      ],
    },
  },
});
