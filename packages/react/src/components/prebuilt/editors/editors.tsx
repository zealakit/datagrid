import { useDataGridMessages } from "../messages/resolve.js";
import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactElement, ReactNode, RefObject } from "react";
import { getSimpleEditorMetadata } from "./editor-metadata.js";
import {
  isSelectOptionObject,
  selectOptionIndex,
  selectOptionLabel,
  selectOptionValue,
} from "../options.js";
import type {
  DataGridColumnEditorComponent,
  DataGridColumnEditorProps,
  DataGridSelectOption,
} from "../types.js";
import type {
  DataGridEditError,
  DataGridEditorA11y,
  DataGridEditorProps,
} from "../../../types/index.js";
import { useIsomorphicLayoutEffect } from "../../../shared/use-isomorphic-layout-effect.js";

type SimpleEditorProps<TRow, TRowId> = DataGridEditorProps<TRow, TRowId, string> & {
  readonly label: string;
};

function useSimpleEditorFocus(
  ref: RefObject<HTMLElement | null>,
  registerFocusTarget: (element: HTMLElement | null) => void,
): void {
  useIsomorphicLayoutEffect(() => {
    registerFocusTarget(ref.current);

    return () => {
      registerFocusTarget(null);
    };
  }, [ref, registerFocusTarget]);
}

function SimpleEditorFrame({
  a11y,
  error,
  children,
}: {
  readonly a11y: DataGridEditorA11y;
  readonly error: DataGridEditError | null;
  readonly children: ReactNode;
}): ReactElement {
  return (
    <div className="data-grid-simple__editor" data-datagrid-editor="">
      {children}
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="data-grid-simple__editor-error">
          {String(error.cause)}
        </span>
      ) : null}
    </div>
  );
}

function handleSimpleEditorKeyDown(
  event: KeyboardEvent<HTMLElement>,
  actions: {
    readonly commit: () => void;
    readonly commitToRange?: () => void;
    readonly cancel: () => void;
  },
): void {
  if (event.key !== "Tab") {
    event.stopPropagation();
  }

  const native = event.nativeEvent;

  if (native.isComposing || native.keyCode === 229) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();

    if ((event.ctrlKey || event.metaKey) && actions.commitToRange) {
      actions.commitToRange();
    } else {
      actions.commit();
    }
  } else if (event.key === "Escape") {
    event.preventDefault();
    actions.cancel();
  }
}

function TextEditor<TRow, TRowId>(props: SimpleEditorProps<TRow, TRowId>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { a11y, error, label, setValue, commit, commitToRange, cancel, registerFocusTarget } =
    props;
  const messages = useDataGridMessages();

  useSimpleEditorFocus(inputRef, registerFocusTarget);

  const value =
    typeof props.value === "string" ? props.value : props.value == null ? "" : String(props.value);

  return (
    <SimpleEditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="data-grid-simple__editor-input"
        type="text"
        aria-label={messages.editCell(label)}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) =>
          handleSimpleEditorKeyDown(event, {
            commit: () => {
              void commit();
            },
            commitToRange: () => {
              void commitToRange?.();
            },
            cancel: () => {
              cancel();
            },
          })
        }
      />
    </SimpleEditorFrame>
  );
}

function NumberEditor<TRow, TRowId>(props: SimpleEditorProps<TRow, TRowId>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { a11y, error, label, setValue, commit, commitToRange, cancel, registerFocusTarget } =
    props;
  const messages = useDataGridMessages();

  useSimpleEditorFocus(inputRef, registerFocusTarget);

  // Type-to-edit seeds a one-character string draft. Normalize a numeric seed
  // into the column's numeric contract before validation can see it.
  useEffect(() => {
    if (typeof props.value === "string" && props.value.trim() !== "") {
      const parsed = Number(props.value);

      if (Number.isFinite(parsed)) {
        setValue(parsed);
      }
    }
  }, [props.value, setValue]);

  const value =
    typeof props.value === "number" && Number.isFinite(props.value)
      ? String(props.value)
      : props.value == null
        ? ""
        : String(props.value);

  return (
    <SimpleEditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="data-grid-simple__editor-input"
        type="number"
        inputMode="decimal"
        step="any"
        aria-label={messages.editCell(label)}
        value={value}
        onChange={(event) => {
          const raw = event.target.value;

          if (raw === "") {
            setValue(null);
            return;
          }

          const parsed = event.target.valueAsNumber;
          // Invalid/partial numeric input becomes an empty draft, never zero.
          setValue(Number.isFinite(parsed) ? parsed : null);
        }}
        onKeyDown={(event) =>
          handleSimpleEditorKeyDown(event, {
            commit: () => {
              void commit();
            },
            commitToRange: () => {
              void commitToRange?.();
            },
            cancel: () => {
              cancel();
            },
          })
        }
      />
    </SimpleEditorFrame>
  );
}

function DateEditor<TRow, TRowId>(props: SimpleEditorProps<TRow, TRowId>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { a11y, error, label, setValue, commit, commitToRange, cancel, registerFocusTarget } =
    props;
  const messages = useDataGridMessages();

  useSimpleEditorFocus(inputRef, registerFocusTarget);

  const value = typeof props.value === "string" ? props.value.slice(0, 10) : "";

  return (
    <SimpleEditorFrame a11y={a11y} error={error}>
      <input
        {...a11y.editorProps}
        ref={inputRef}
        className="data-grid-simple__editor-input"
        type="date"
        aria-label={messages.editCell(label)}
        value={value}
        onChange={(event) => {
          const raw = event.target.value;
          setValue(raw === "" ? null : raw);
        }}
        onKeyDown={(event) =>
          handleSimpleEditorKeyDown(event, {
            commit: () => {
              void commit();
            },
            commitToRange: () => {
              void commitToRange?.();
            },
            cancel: () => {
              cancel();
            },
          })
        }
      />
    </SimpleEditorFrame>
  );
}

function selectOptionKey(option: DataGridSelectOption<unknown>, index: number): string {
  const value = selectOptionValue(option);

  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? `${typeof value}:${String(value)}`
    : `option-${index}`;
}

function SelectEditor<TRow, TRowId>({
  options,
  ...props
}: SimpleEditorProps<TRow, TRowId> & {
  readonly options: readonly DataGridSelectOption<unknown>[];
}): ReactElement {
  const selectRef = useRef<HTMLSelectElement>(null);
  const { a11y, error, label, setValue, commit, commitToRange, cancel, registerFocusTarget } =
    props;
  const messages = useDataGridMessages();

  useSimpleEditorFocus(selectRef, registerFocusTarget);

  const selectedIndex = selectOptionIndex(options, props.value);

  return (
    <SimpleEditorFrame a11y={a11y} error={error}>
      <select
        {...a11y.editorProps}
        ref={selectRef}
        className="data-grid-simple__editor-input"
        aria-label={messages.editCell(label)}
        value={selectedIndex >= 0 ? String(selectedIndex) : ""}
        onChange={(event) => {
          const index = Number(event.target.value);
          const option = Number.isInteger(index) ? options[index] : undefined;

          setValue(option === undefined ? null : selectOptionValue(option));
          void commit();
        }}
        onKeyDown={(event) =>
          handleSimpleEditorKeyDown(event, {
            commit: () => {
              void commit();
            },
            commitToRange: () => {
              void commitToRange?.();
            },
            cancel: () => {
              cancel();
            },
          })
        }
      >
        <option value="" disabled>
          Select…
        </option>
        {options.map((option, index) => (
          <option
            key={selectOptionKey(option, index)}
            value={String(index)}
            disabled={isSelectOptionObject(option) && option.disabled === true}
          >
            {selectOptionLabel(option)}
          </option>
        ))}
      </select>
    </SimpleEditorFrame>
  );
}

function BooleanEditor<TRow, TRowId>(props: SimpleEditorProps<TRow, TRowId>): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const { a11y, error, label, setValue, commit, commitToRange, cancel, registerFocusTarget } =
    props;
  const messages = useDataGridMessages();

  useSimpleEditorFocus(inputRef, registerFocusTarget);

  const checked = props.value === true;

  return (
    <SimpleEditorFrame a11y={a11y} error={error}>
      <label className="data-grid-simple__editor-checkbox">
        <input
          {...a11y.editorProps}
          ref={inputRef}
          type="checkbox"
          aria-label={messages.editCell(label)}
          checked={checked}
          onChange={(event) => {
            setValue(event.target.checked);
            void commit();
          }}
          onKeyDown={(event) =>
            handleSimpleEditorKeyDown(event, {
              commit: () => {
                void commit();
              },
              commitToRange: () => {
                void commitToRange?.();
              },
              cancel: () => {
                cancel();
              },
            })
          }
        />
        <span>{checked ? messages.yes : messages.no}</span>
      </label>
    </SimpleEditorFrame>
  );
}

/**
 * The single editor component registered on Simple columns. The existing
 * DataGridEditor mounts it for the active session; this slot only selects a
 * default editor or renders the custom editor through the same contract.
 */
export function SimpleEditorSlot<TRow, TRowId>(
  props: DataGridEditorProps<TRow, TRowId, string>,
): ReactElement | null {
  const metadata = getSimpleEditorMetadata<TRow>(props.column);

  if (!metadata) {
    return null;
  }

  if (metadata.editor) {
    const Editor = metadata.editor as DataGridColumnEditorComponent<TRow, unknown>;
    const editorProps = props as unknown as DataGridColumnEditorProps<TRow, unknown>;

    return <Editor {...editorProps} />;
  }

  switch (metadata.type) {
    case "text":
      return <TextEditor {...props} label={metadata.label} />;
    case "number":
      return <NumberEditor {...props} label={metadata.label} />;
    case "date":
      return <DateEditor {...props} label={metadata.label} />;
    case "select":
      if (!metadata.options || metadata.options.length === 0) {
        return <TextEditor {...props} label={metadata.label} />;
      }

      return <SelectEditor {...props} label={metadata.label} options={metadata.options} />;
    case "boolean":
      return <BooleanEditor {...props} label={metadata.label} />;
    default:
      return null;
  }
}
