import { defineComponent, h } from "vue";
import type { PropType } from "vue";
import type { DataGrid } from "@zealakit/datagrid-dom/types/index";

// oxlint-disable-next-line typescript/no-explicit-any -- base components are generic over app IDs
type AnyGrid = DataGrid<any, any, any>;

export const GridHeader = defineComponent({
  name: "DataGridHeader",
  props: { as: { type: String, default: "div" } },
  setup(props, { slots }) {
    return () => h(props.as, { role: "rowgroup", "data-grid-header": "" }, slots.default?.());
  },
});

export const GridBody = defineComponent({
  name: "DataGridBody",
  props: { as: { type: String, default: "div" } },
  setup(props, { slots }) {
    return () => h(props.as, { role: "rowgroup", "data-grid-body": "" }, slots.default?.());
  },
});

export const GridHeaderRow = defineComponent({
  name: "DataGridHeaderRow",
  props: {
    as: { type: String, default: "div" },
    rowIndex: { type: Number, default: 1 },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        { role: "row", "aria-rowindex": props.rowIndex, "data-grid-header-row": "" },
        slots.default?.(),
      );
  },
});

export const GridColumnHeader = defineComponent({
  name: "DataGridColumnHeader",
  props: {
    as: { type: String, default: "div" },
    colIndex: { type: Number, default: undefined },
    sortDirection: { type: String as PropType<"asc" | "desc" | undefined>, default: undefined },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          role: "columnheader",
          ...(props.colIndex !== undefined ? { "aria-colindex": props.colIndex } : {}),
          ...(props.sortDirection === "asc"
            ? { "aria-sort": "ascending" }
            : props.sortDirection === "desc"
              ? { "aria-sort": "descending" }
              : {}),
        },
        slots.default?.(),
      );
  },
});

export const GridSelectableColumnHeader = defineComponent({
  name: "DataGridSelectableColumnHeader",
  props: {
    instance: { type: Object as PropType<AnyGrid>, required: true },
    columnId: { type: null as unknown as PropType<unknown>, required: true },
    as: { type: String, default: "div" },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          role: "columnheader",
          tabindex: -1,
          onClick: () => props.instance.selectColumn(props.columnId),
        },
        slots.default?.(),
      );
  },
});

export const GridRowHeader = defineComponent({
  name: "DataGridRowHeader",
  props: {
    as: { type: String, default: "div" },
    instance: { type: Object as PropType<AnyGrid>, default: undefined },
    rowId: {
      type: [String, Number, Object] as PropType<string | number | Record<string, unknown>>,
    },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          role: "rowheader",
          ...(props.instance && props.rowId !== undefined
            ? { onClick: () => props.instance?.selectRow(props.rowId) }
            : {}),
        },
        slots.default?.(),
      );
  },
});

export const GridCornerHeader = defineComponent({
  name: "DataGridCornerHeader",
  props: {
    instance: { type: Object as PropType<AnyGrid>, default: undefined },
    as: { type: String, default: "div" },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          role: "columnheader",
          ...(props.instance ? { onClick: () => props.instance?.selectAll() } : {}),
        },
        slots.default?.(),
      );
  },
});

export const GridColumnResizeHandle = defineComponent({
  name: "DataGridColumnResizeHandle",
  props: {
    as: { type: String, default: "button" },
    label: { type: String, default: "Resize column" },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          type: props.as === "button" ? "button" : undefined,
          role: "separator",
          "aria-orientation": "vertical",
          "aria-label": props.label,
          "data-grid-column-resize-handle": "",
        },
        slots.default?.(),
      );
  },
});

export const GridRowResizeHandle = defineComponent({
  name: "DataGridRowResizeHandle",
  props: {
    as: { type: String, default: "button" },
    label: { type: String, default: "Resize row" },
  },
  setup(props, { slots }) {
    return () =>
      h(
        props.as,
        {
          type: props.as === "button" ? "button" : undefined,
          role: "separator",
          "aria-orientation": "horizontal",
          "aria-label": props.label,
          "data-grid-row-resize-handle": "",
        },
        slots.default?.(),
      );
  },
});
