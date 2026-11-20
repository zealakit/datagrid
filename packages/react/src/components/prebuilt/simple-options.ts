import type { ReactNode } from "react";
import type { DataGridSelectOption } from "./simple-types.js";

export type SelectOptionObject<TValue> = {
  readonly value: TValue;
  readonly label: ReactNode;
  readonly disabled?: boolean;
};

export function isSelectOptionObject<TValue>(
  option: DataGridSelectOption<TValue>,
): option is SelectOptionObject<TValue> {
  return typeof option === "object" && option !== null && "value" in option && "label" in option;
}

export function selectOptionValue<TValue>(option: DataGridSelectOption<TValue>): TValue {
  return isSelectOptionObject(option) ? option.value : option;
}

export function selectOptionLabel<TValue>(option: DataGridSelectOption<TValue>): ReactNode {
  return isSelectOptionObject(option) ? option.label : String(option);
}

export function selectOptionIndex(
  options: readonly DataGridSelectOption<unknown>[],
  value: unknown,
): number {
  return options.findIndex((option) => Object.is(selectOptionValue(option), value));
}
