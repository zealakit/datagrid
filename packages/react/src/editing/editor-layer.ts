import { createContext } from "react";

/**
 * True inside an editor that `DataGridEditor` registered as an engine layer (E13). The engine
 * then decides Escape: it goes to whatever is open above the editor first, and to the editor
 * only when the editor is on top.
 */
export const EditorLayerContext = createContext(false);

/** Grids whose current edit holds an engine layer: their keyboard handler leaves Escape alone. */
export const layeredGrids = new WeakSet<object>();
