import { createCellErrorStore } from "../../lib/cell-errors";

const store = createCellErrorStore("uc-shadcn-hookform-zod");

export const setCellError = store.setCellError;
export const getCellError = store.getCellError;
export const useCellError = store.useCellError;
