import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { COLUMNS_IN_ORDER, COLUMN_DEFINITIONS, type AdvancedColumnId } from "./model";
import type { FeatureFlags } from "./layout";
import {
  createFilterDraft,
  describeFilter,
  isFilterReady,
  operatorsForColumn,
  OPERATOR_LABELS,
  type ColumnFilter,
  type GridView,
  type FilterDraft,
  type FilterOperator,
  type FilterValue,
  type SortDirection,
  type SortState,
} from "./view-model";

export type AdvancedGridToolbarProps = {
  readonly features: FeatureFlags;
  readonly view: GridView;
  readonly visibleCount: number;
  readonly onViewChange: (view: GridView) => void;
  readonly onRefresh: () => void;
  readonly onReset: () => void;
};

function FilterValueControl({
  draft,
  onChange,
}: {
  readonly draft: FilterDraft;
  readonly onChange: (value: FilterValue) => void;
}): ReactElement {
  const definition = COLUMN_DEFINITIONS[draft.columnId];

  if (draft.operator === "is") {
    return (
      <select
        className="adg-control"
        aria-label="Filter value"
        value={draft.value === null ? "" : String(draft.value)}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === "" ? null : raw === "true");
        }}
      >
        <option value="">Any</option>
        <option value="true">Enabled</option>
        <option value="false">Disabled</option>
      </select>
    );
  }

  if (draft.operator === "in") {
    const selected = Array.isArray(draft.value) ? draft.value : [];

    return (
      <fieldset className="adg-filter-values" aria-label="Filter values">
        {(definition.options ?? []).map((option) => {
          const isSelected = selected.includes(option);

          return (
            <label
              key={option}
              className={isSelected ? "adg-filter-value is-selected" : "adg-filter-value"}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => {
                  onChange(
                    isSelected
                      ? selected.filter((entry) => entry !== option)
                      : [...selected, option],
                  );
                }}
              />
              <span>{option}</span>
            </label>
          );
        })}
      </fieldset>
    );
  }

  if (definition.kind === "number") {
    return (
      <input
        className="adg-control"
        aria-label="Filter value"
        type="number"
        value={typeof draft.value === "number" ? String(draft.value) : ""}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === "" ? null : Number(raw));
        }}
      />
    );
  }

  return (
    <input
      className="adg-control"
      aria-label="Filter value"
      type={definition.kind === "date" ? "date" : "text"}
      value={typeof draft.value === "string" ? draft.value : ""}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function AdvancedGridToolbar({
  features,
  view,
  visibleCount,
  onViewChange,
  onRefresh,
  onReset,
}: AdvancedGridToolbarProps) {
  const [draft, setDraft] = useState<FilterDraft>(() => createFilterDraft("role"));
  const filterSeq = useRef(0);

  const setSort = (sort: SortState): void => {
    onViewChange({ ...view, sort });
  };

  const handleSortColumn = (raw: string): void => {
    if (raw === "") {
      setSort(null);
      return;
    }

    const columnId = raw as AdvancedColumnId;
    setSort({ columnId, direction: view.sort?.direction ?? "asc" });
  };

  const handleSortDirection = (direction: SortDirection): void => {
    if (!view.sort) {
      return;
    }

    setSort({ columnId: view.sort.columnId, direction });
  };

  const addFilter = (): void => {
    if (!isFilterReady(draft)) {
      return;
    }

    filterSeq.current += 1;
    const filter: ColumnFilter = {
      id: `filter-${filterSeq.current}`,
      columnId: draft.columnId,
      operator: draft.operator,
      value: draft.value,
    };

    onViewChange({ ...view, filters: [...view.filters, filter] });
  };

  const removeFilter = (id: string): void => {
    onViewChange({ ...view, filters: view.filters.filter((filter) => filter.id !== id) });
  };

  const canAddFilter = isFilterReady(draft);

  return (
    <div className="adg-toolbar">
      <div className="adg-toolbar-row">
        {features.search ? (
          <div className="adg-field adg-field-grow">
            <label className="adg-field-label" htmlFor="adg-search">
              Search
            </label>
            <div className="adg-search">
              <input
                id="adg-search"
                className="adg-control"
                type="search"
                placeholder="Name, email, role, skill…"
                value={view.query}
                onChange={(event) => onViewChange({ ...view, query: event.target.value })}
                data-testid="adg-search"
              />
              {view.query ? (
                <button
                  type="button"
                  className="adg-button is-quiet"
                  onClick={() => onViewChange({ ...view, query: "" })}
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {features.sorting ? (
          <div className="adg-field">
            <label className="adg-field-label" htmlFor="adg-sort-column">
              Sort by
            </label>
            <div className="adg-inline">
              <select
                id="adg-sort-column"
                className="adg-control"
                value={view.sort?.columnId ?? ""}
                onChange={(event) => handleSortColumn(event.target.value)}
                data-testid="adg-sort-column"
              >
                <option value="">None</option>
                {COLUMNS_IN_ORDER.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.label}
                  </option>
                ))}
              </select>
              <div className="adg-segmented">
                <button
                  type="button"
                  className={
                    view.sort?.direction === "asc" ? "adg-segment is-active" : "adg-segment"
                  }
                  aria-pressed={view.sort?.direction === "asc"}
                  disabled={!view.sort}
                  onClick={() => handleSortDirection("asc")}
                >
                  Asc
                </button>
                <button
                  type="button"
                  className={
                    view.sort?.direction === "desc" ? "adg-segment is-active" : "adg-segment"
                  }
                  aria-pressed={view.sort?.direction === "desc"}
                  disabled={!view.sort}
                  onClick={() => handleSortDirection("desc")}
                >
                  Desc
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="adg-field adg-field-end">
          <span className="adg-field-label">Rows in view</span>
          <div className="adg-inline">
            <strong className="adg-visible-count" data-testid="adg-visible-count">
              {visibleCount}
            </strong>
            <button type="button" className="adg-button" onClick={onReset}>
              Reset view
            </button>
          </div>
        </div>
      </div>

      {features.filters ? (
        <div className="adg-filters">
          <div className="adg-filter-builder">
            <label className="adg-field">
              <span className="adg-field-label">Filter column</span>
              <select
                className="adg-control"
                aria-label="Filter column"
                value={draft.columnId}
                onChange={(event) =>
                  setDraft(createFilterDraft(event.target.value as AdvancedColumnId))
                }
              >
                {COLUMNS_IN_ORDER.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="adg-field">
              <span className="adg-field-label">Operator</span>
              <select
                className="adg-control"
                aria-label="Filter operator"
                value={draft.operator}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    operator: event.target.value as FilterOperator,
                    value: null,
                  })
                }
              >
                {operatorsForColumn(draft.columnId).map((operator) => (
                  <option key={operator} value={operator}>
                    {OPERATOR_LABELS[operator]}
                  </option>
                ))}
              </select>
            </label>
            <div className="adg-field">
              <span className="adg-field-label">Value</span>
              <FilterValueControl
                draft={draft}
                onChange={(value) => setDraft({ ...draft, value })}
              />
            </div>
            <button
              type="button"
              className="adg-button is-primary"
              disabled={!canAddFilter}
              onClick={addFilter}
              data-testid="adg-add-filter"
            >
              Add filter
            </button>
            <button type="button" className="adg-button" onClick={onRefresh}>
              Refresh view
            </button>
          </div>
          {view.filters.length > 0 ? (
            <ul className="adg-chips" aria-label="Active filters">
              {view.filters.map((filter) => (
                <li key={filter.id} className="adg-chip-item">
                  <span>{describeFilter(filter)}</span>
                  <button
                    type="button"
                    className="adg-chip-remove"
                    aria-label={`Remove filter ${describeFilter(filter)}`}
                    onClick={() => removeFilter(filter.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adg-hint">
              Filters combine with AND. Try <em>Role is any of Engineer</em> or{" "}
              <em>Salary greater than 100000</em>.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
