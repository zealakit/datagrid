import type { ReactElement } from "react";
import type { EmployeeColumnId, Employee } from "./model";
import { formatCellValue } from "./view-model";

function statusClass(status: string): string {
  return `is-status-${status.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function Empty(): ReactElement {
  return <span className="adg-empty">—</span>;
}

export type CellContentProps = {
  readonly row: Employee;
  readonly columnId: EmployeeColumnId;
};

/**
 * App-owned display renderers. Editing never renders through this component:
 * the adapter only mounts the column editor for the active editing cell.
 */
export function CellContent({ row, columnId }: CellContentProps): ReactElement {
  switch (columnId) {
    case "name":
      return row.name ? <span className="adg-value is-name">{row.name}</span> : <Empty />;
    case "age":
      return row.age === null ? <Empty /> : <span className="adg-value is-number">{row.age}</span>;
    case "email":
      return row.email ? (
        <span className="adg-value is-email" title={row.email}>
          {row.email}
        </span>
      ) : (
        <Empty />
      );
    case "role":
      return row.role ? <span className="adg-chip">{row.role}</span> : <Empty />;
    case "department":
      return row.department ? (
        <span className="adg-chip is-neutral">{row.department}</span>
      ) : (
        <Empty />
      );
    case "status":
      return row.status ? (
        <span className={`adg-chip ${statusClass(row.status)}`}>{row.status}</span>
      ) : (
        <Empty />
      );
    case "skills": {
      if (row.skills.length === 0) {
        return <Empty />;
      }

      const visible = row.skills.slice(0, 2);
      const hidden = row.skills.length - visible.length;

      return (
        <span className="adg-tags">
          {visible.map((skill) => (
            <span key={skill} className="adg-tag">
              {skill}
            </span>
          ))}
          {hidden > 0 ? <span className="adg-tag is-more">+{hidden}</span> : null}
        </span>
      );
    }
    case "joinDate":
      return row.joinDate ? <span className="adg-value is-date">{row.joinDate}</span> : <Empty />;
    case "salary":
      return row.salary === null ? (
        <Empty />
      ) : (
        <span className="adg-value is-number">{formatCellValue(row, "salary")}</span>
      );
    case "active":
      return (
        <span className={row.active ? "adg-bool is-on" : "adg-bool is-off"}>
          <span className="adg-dot" aria-hidden="true" />
          {row.active ? "Enabled" : "Disabled"}
        </span>
      );
  }
}
