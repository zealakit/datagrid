import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactElement } from "react";
import { useDataGridEditorFocusTarget, useDataGridEditorKeyboard } from "@zealakit/datagrid-react";
import type { DataGridColumnEditorProps } from "@zealakit/datagrid-react";

const POPOVER_MAX_HEIGHT = 260;
const POPOVER_GAP = 4;

type PopoverPosition = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
};

type MultiSelectEditorProps<TRow, TValue extends string> = DataGridColumnEditorProps<
  TRow,
  readonly TValue[]
> & {
  readonly options: readonly TValue[];
  readonly label: string;
};

function measurePopover(trigger: HTMLElement | null): PopoverPosition {
  const rect = trigger?.getBoundingClientRect() ?? {
    left: 0,
    top: 0,
    bottom: 0,
    width: 220,
  };
  const fitsBelow = rect.bottom + POPOVER_GAP + POPOVER_MAX_HEIGHT <= window.innerHeight;
  const top = fitsBelow
    ? rect.bottom + POPOVER_GAP
    : Math.max(8, rect.top - POPOVER_MAX_HEIGHT - POPOVER_GAP);

  return { left: rect.left, top, width: Math.max(rect.width, 220) };
}

/**
 * Checkbox popover editor for multi-value columns. The popover is portaled so
 * the grid's fixed cell height never clips it; focus and Tab stay explicit.
 */
export function MultiSelectEditor<TRow, TValue extends string>({
  options,
  label,
  value,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
  a11y,
  error,
}: MultiSelectEditorProps<TRow, TValue>): ReactElement {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [open, setOpen] = useState(true);
  const [position, setPosition] = useState<PopoverPosition>({ left: 0, top: 0, width: 220 });
  const selected = options.filter((option) => Array.isArray(value) && value.includes(option));
  useDataGridEditorFocusTarget(triggerRef, registerFocusTarget);
  const handleEditorKeyDown = useDataGridEditorKeyboard({
    commit: () => {
      void commit();
    },
    cancel,
  });

  useEffect(() => {
    if (!open) {
      return;
    }

    setPosition(measurePopover(triggerRef.current));

    const firstOption = optionRefs.current[0];

    if (firstOption) {
      registerFocusTarget(firstOption);
    }
  }, [open, registerFocusTarget]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onReposition = () => setPosition(measurePopover(triggerRef.current));

    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);

    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  const toggle = (option: TValue) => {
    setValue(
      selected.includes(option)
        ? selected.filter((entry) => entry !== option)
        : [...selected, option],
    );
  };

  const focusOption = (index: number) => {
    const count = optionRefs.current.length;
    const nextIndex = ((index % count) + count) % count;
    optionRefs.current[nextIndex]?.focus();
  };

  const handleOptionKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(index + 1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index - 1);
      return;
    }

    handleEditorKeyDown(event);
  };

  const popoverStyle = {
    left: `${position.left}px`,
    top: `${position.top}px`,
    width: `${position.width}px`,
  } satisfies CSSProperties;

  return (
    <div className="demo-editor demo-multiselect" data-datagrid-editor="">
      <button
        {...a11y.editorProps}
        ref={triggerRef}
        type="button"
        className="demo-editor__input demo-multiselect__trigger"
        aria-label={`Edit ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          // A double-click that started editing can deliver its second click to
          // this newly mounted trigger; do not open the popover for that click.
          if (event.detail > 1) {
            return;
          }

          setOpen((current) => !current);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          } else if ((event.key === "Enter" || event.key === "ArrowDown") && !open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
          } else {
            handleEditorKeyDown(event);
          }
        }}
      >
        {selected.length > 0 ? selected.join(", ") : "Select…"}
      </button>
      {error && a11y.errorProps ? (
        <span {...a11y.errorProps} className="demo-editor__error">
          {String(error.cause)}
        </span>
      ) : null}
      {open
        ? createPortal(
            <div
              className="demo-multiselect-popover"
              data-datagrid-editor=""
              data-demo-multiselect-popover=""
              role="dialog"
              aria-label={`Select ${label}`}
              style={popoverStyle}
            >
              <p className="demo-multiselect-popover__title">{label}</p>
              <div className="demo-multiselect-popover__options">
                {options.map((option, index) => (
                  <label key={option} className="demo-multiselect-popover__option">
                    <input
                      ref={(element) => {
                        optionRefs.current[index] = element;
                      }}
                      type="checkbox"
                      checked={selected.includes(option)}
                      onChange={() => toggle(option)}
                      onKeyDown={(event) => handleOptionKeyDown(event, index)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
              <div className="demo-multiselect-popover__actions">
                <span className="demo-multiselect-popover__count">{selected.length} selected</span>
                <button type="button" className="demo-button" onClick={() => cancel()}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="demo-button demo-button--primary"
                  onClick={() => void commit()}
                >
                  Done
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
