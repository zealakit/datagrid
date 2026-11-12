import { Fragment } from "react";
import type { ReactElement } from "react";
import type { DataGridContextMenuRenderProps } from "@zealakit/datagrid-react";
import type { Employee } from "@mock-data/employees";

type FullGridMenuProps = DataGridContextMenuRenderProps<Employee, number, string>;

/**
 * Application-owned menu content. The adapter owns the positioned menu surface,
 * keyboard navigation, focus, outside-click, and action execution; this file
 * owns only the visuals and item markup.
 */
export function FullGridMenu({ items, getItemProps }: FullGridMenuProps): ReactElement {
  return (
    <div className="full-grid-menu">
      {items.map((action, index) => {
        const previous = items[index - 1];
        const showSeparator = previous !== undefined && previous.group !== action.group;

        return (
          <Fragment key={action.id}>
            {showSeparator ? <hr className="full-grid-menu__separator" /> : null}
            <button type="button" className="full-grid-menu__item" {...getItemProps(action)}>
              <span>{action.label}</span>
              {action.shortcut ? (
                <span className="full-grid-menu__shortcut" aria-hidden="true">
                  {action.shortcut}
                </span>
              ) : null}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
