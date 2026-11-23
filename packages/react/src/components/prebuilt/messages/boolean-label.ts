import { createElement } from "react";
import type { ReactElement } from "react";
import { useDataGridMessages } from "./resolve.js";

/** Default display of a boolean cell: localized Yes/No, empty for null. */
export function BooleanLabel({ value }: { readonly value: boolean | null }): ReactElement | null {
  const messages = useDataGridMessages();

  return value === null ? null : createElement("span", null, value ? messages.yes : messages.no);
}

export function booleanLabelNode(value: unknown): ReactElement | string {
  return value === true || value === false ? createElement(BooleanLabel, { value }) : "";
}
