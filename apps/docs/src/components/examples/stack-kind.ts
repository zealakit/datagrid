export type StackKind = "react" | "vue" | "svelte" | "css" | "ts" | "file";

const STACK_LABELS: Record<StackKind, string> = {
  react: "React",
  vue: "Vue",
  svelte: "Svelte",
  css: "CSS",
  ts: "TS",
  file: "File",
};

export function getStackKind(file: string, lang?: string): StackKind {
  const extension = file.split(".").pop()?.toLowerCase() ?? "";
  const normalizedLang = lang?.toLowerCase();

  if (normalizedLang === "css" || extension === "css") {
    return "css";
  }
  if (normalizedLang === "vue" || extension === "vue") {
    return "vue";
  }
  if (normalizedLang === "svelte" || extension === "svelte") {
    return "svelte";
  }
  if (extension === "tsx" || extension === "jsx") {
    return "react";
  }
  if (
    normalizedLang === "ts" ||
    normalizedLang === "typescript" ||
    normalizedLang === "js" ||
    normalizedLang === "javascript" ||
    extension === "ts" ||
    extension === "js" ||
    extension === "mts" ||
    extension === "cts"
  ) {
    return "ts";
  }

  return "file";
}

export function getStackLabel(kind: StackKind): string {
  return STACK_LABELS[kind];
}
