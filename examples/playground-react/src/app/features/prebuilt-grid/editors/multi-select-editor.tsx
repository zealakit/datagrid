import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { createPortal } from "react-dom";
import { COLUMN_DEFINITIONS, SKILLS, type EmployeeColumnId, type Skill } from "../model";
import { EditorFrame, isComposingEvent, useEditorFocus } from "./editor-shell";
import type { EmployeeEditorProps } from "./text-editors";

type PopoverPosition = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
};

const POPOVER_MAX_HEIGHT = 248;
const POPOVER_GAP = 4;

function readSelection(value: unknown): Skill[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry): entry is Skill => SKILLS.some((skill) => skill === entry));
}

function measure(trigger: HTMLElement | null): PopoverPosition {
  const rect = trigger?.getBoundingClientRect() ?? {
    left: 0,
    top: 0,
    bottom: 0,
    width: 200,
  };
  const fitsBelow = rect.bottom + POPOVER_GAP + POPOVER_MAX_HEIGHT <= window.innerHeight;
  const top = fitsBelow
    ? rect.bottom + POPOVER_GAP
    : Math.max(8, rect.top - POPOVER_MAX_HEIGHT - POPOVER_GAP);

  return { left: rect.left, top, width: Math.max(rect.width, 210) };
}

/**
 * Playground-level multi-select editor.
 *
 * The draft lives in the Core editing session (`setValue`); the picker only
 * renders it. It never writes to application data and never commits because it
 * closed or lost focus: the user presses Done/Enter to commit or
 * Cancel/Escape to discard.
 */
export function MultiSelectCellEditor(props: EmployeeEditorProps): ReactElement {
  const { value, column, a11y, error, setValue, commit, cancel, registerFocusTarget } = props;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [open, setOpen] = useState(true);
  const [position, setPosition] = useState<PopoverPosition>({ left: 0, top: 0, width: 210 });
  const selected = readSelection(value);
  const label = COLUMN_DEFINITIONS[column.id as EmployeeColumnId].label;

  useEditorFocus(triggerRef, registerFocusTarget);

  // Mounting open (like a spreadsheet picker) needs the popover focus target
  // registered after it has been laid out and positioned.
  useEffect(() => {
    if (!open) {
      return;
    }

    setPosition(measure(triggerRef.current));
    const firstOption = optionRefs.current[0];

    if (firstOption) {
      registerFocusTarget(firstOption);
    }
  }, [open, registerFocusTarget]);

  const toggle = (skill: Skill): void => {
    const next = selected.includes(skill)
      ? selected.filter((entry) => entry !== skill)
      : [...selected, skill];

    setValue(next);
  };

  const focusOption = (index: number): void => {
    const count = optionRefs.current.length;
    const nextIndex = ((index % count) + count) % count;

    optionRefs.current[nextIndex]?.focus();
  };

  const handleOptionKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number): void => {
    if (event.key !== "Tab") {
      event.stopPropagation();
    }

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

    if (isComposingEvent(event)) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      void commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  };

  return (
    <EditorFrame a11y={a11y} error={error}>
      <button
        ref={triggerRef}
        type="button"
        className="adg-editor-input adg-multiselect-trigger"
        aria-label={`Edit ${label.toLowerCase()}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") {
            event.stopPropagation();
          }

          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          } else if ((event.key === "Enter" || event.key === "ArrowDown") && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {selected.length > 0 ? selected.join(", ") : "Select skills"}
      </button>
      {open
        ? createPortal(
            <div
              className="adg-popover"
              data-adg-popover=""
              role="dialog"
              aria-label={`Select ${label.toLowerCase()}`}
              style={{
                left: `${position.left}px`,
                top: `${position.top}px`,
                width: `${position.width}px`,
              }}
            >
              <p className="adg-popover-title">{label}</p>
              <div className="adg-popover-options">
                {SKILLS.map((skill, index) => (
                  <label key={skill} className="adg-popover-option">
                    <input
                      ref={(element) => {
                        optionRefs.current[index] = element;
                      }}
                      type="checkbox"
                      checked={selected.includes(skill)}
                      onChange={() => toggle(skill)}
                      onKeyDown={(event) => handleOptionKeyDown(event, index)}
                    />
                    {skill}
                  </label>
                ))}
              </div>
              <div className="adg-popover-actions">
                <span className="adg-popover-count">{selected.length} selected</span>
                <button type="button" className="adg-button" onClick={() => cancel()}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="adg-button is-primary"
                  onClick={() => void commit()}
                >
                  Done
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </EditorFrame>
  );
}
