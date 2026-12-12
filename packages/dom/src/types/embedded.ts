export type DataGridBoundaryEdge = "top" | "bottom" | "left" | "right" | "escape";

export type DataGridEmbeddedOptions = {
  readonly enabled?: boolean;
  readonly preventScrollOnFocus?: boolean;
  readonly allowPassiveFocusFallback?: boolean;
  readonly stopKeyPropagation?: boolean;
  readonly tabBehavior?: "exit" | "navigate";
  readonly commitOnBlurOutside?: boolean;
  readonly clearSelectionOnBlurOutside?: boolean;
  readonly autoVirtualize?: boolean;
  readonly maxHeight?: number | string;
  readonly ignoreKey?: (event: KeyboardEvent) => boolean;
  readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};

export type ResolvedDataGridEmbeddedOptions = {
  readonly enabled: true;
  readonly preventScrollOnFocus: boolean;
  readonly allowPassiveFocusFallback: boolean;
  readonly stopKeyPropagation: boolean;
  readonly tabBehavior: "exit" | "navigate";
  readonly commitOnBlurOutside: boolean;
  readonly clearSelectionOnBlurOutside: boolean;
  readonly autoVirtualize: boolean;
  readonly maxHeight?: number | string;
  readonly ignoreKey?: (event: KeyboardEvent) => boolean;
  readonly onBoundaryExit?: (edge: DataGridBoundaryEdge, event: KeyboardEvent) => void;
};
