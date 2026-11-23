import { createContext, useContext } from "react";
import { dataGridMessagesEn } from "./en.js";
import type { DataGridMessages } from "./types.js";

/** English defaults merged with an application's partial overrides. */
export function resolveDataGridMessages(overrides?: Partial<DataGridMessages>): DataGridMessages {
  if (!overrides) {
    return dataGridMessagesEn;
  }

  const merged: Record<string, unknown> = { ...dataGridMessagesEn };

  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }

  return Object.freeze(merged) as DataGridMessages;
}

/** Internal to Prebuilt: view components read the resolved messages from here. */
export const DataGridMessagesContext = createContext<DataGridMessages>(dataGridMessagesEn);

export function useDataGridMessages(): DataGridMessages {
  return useContext(DataGridMessagesContext);
}
