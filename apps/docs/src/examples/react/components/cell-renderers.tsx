import type { ReactElement } from "react";

export function EmptyCell(): ReactElement {
  return <span className="demo-muted">—</span>;
}

export function NumberCell({ value }: { readonly value: number | null }): ReactElement {
  return value == null ? <EmptyCell /> : <span className="demo-num">{String(value)}</span>;
}

export function BooleanCell({ value }: { readonly value: boolean }): ReactElement {
  return (
    <span className={value ? "demo-bool demo-bool--on" : "demo-bool demo-bool--off"}>
      <span className="demo-bool__dot" aria-hidden="true" />
      {value ? "Enabled" : "Disabled"}
    </span>
  );
}

function statusClass(status: string): string {
  switch (status) {
    case "Active":
      return "demo-badge--active";
    case "On leave":
      return "demo-badge--warning";
    case "Contract":
      return "demo-badge--info";
    default:
      return "demo-badge--inactive";
  }
}

export function StatusBadge({ status }: { readonly status: string }): ReactElement {
  return <span className={`demo-badge ${statusClass(status)}`}>{status}</span>;
}

export function SkillsCell({ skills }: { readonly skills: readonly string[] }): ReactElement {
  if (skills.length === 0) {
    return <EmptyCell />;
  }

  const visible = skills.slice(0, 2);
  const hidden = skills.length - visible.length;

  return (
    <span className="demo-badge-row">
      {visible.map((skill) => (
        <span key={skill} className="demo-badge demo-badge--skill">
          {skill}
        </span>
      ))}
      {hidden > 0 ? <span className="demo-badge demo-badge--more">+{hidden}</span> : null}
    </span>
  );
}
