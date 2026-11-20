import type {
  DataGridColumnEditorComponent,
  DataGridColumnType,
  DataGridSelectOption,
} from "./simple-types.js";

/**
 * The default editor slot resolves column-specific editor information from the
 * existing column object. This is metadata lookup, not a second editor
 * registry: the editor is still registered through DataGridColumn.component and
 * mounted by the existing DataGridEditor.
 */
export type SimpleEditorMetadata<TRow> = {
  readonly type: DataGridColumnType;
  readonly label: string;
  readonly options?: readonly DataGridSelectOption<unknown>[];
  readonly editor?: DataGridColumnEditorComponent<TRow, unknown>;
};

const editorMetadata = new WeakMap<object, SimpleEditorMetadata<unknown>>();

export function registerSimpleEditorMetadata<TRow>(
  column: object,
  metadata: SimpleEditorMetadata<TRow>,
): void {
  editorMetadata.set(column, metadata as SimpleEditorMetadata<unknown>);
}

export function getSimpleEditorMetadata<TRow>(
  column: object,
): SimpleEditorMetadata<TRow> | undefined {
  return editorMetadata.get(column) as SimpleEditorMetadata<TRow> | undefined;
}
