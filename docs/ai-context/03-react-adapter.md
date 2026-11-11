# Zealakit Data Grid — React Adapter & API

> Tài liệu cho `@zealakit/datagrid-react@1.0.0`.
> Nguồn tham chiếu: `packages/react/README.md`, `packages/react/src/*`, `packages/react/dist/index.d.ts`.

> **Cập nhật kiến trúc:** package hiện tổ chức public API thành ba lớp dưới một entry point:
> **Hooks & Functions** (`functions/`, `hooks/`), **Base Components** (`components/base/`), và
> **Prebuilt Components** (`components/prebuilt/`, `<DataGrid>`). Các thuật ngữ “Simple API” và
> “Advanced API” trong tài liệu cũ tương ứng với Prebuilt Components và Hooks & Functions +
> Base Components. Cả ba lớp dùng chung một instance/engine; xem mục 0 và README tiếng Anh.

## 0. Ba lớp API và hướng phụ thuộc

```text
Core Engine
    |
Hooks & Functions
    |
Base Components
    |
Prebuilt Components (DataGrid)
```

- **Hooks & Functions:** `createDataGrid`, `useDataGrid*`, `getDataGrid*Props`; không phụ thuộc
  Base/Prebuilt.
- **Base Components:** `Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`, `GridCell`,
  `GridColumnHeader`, `GridEditor`, resize handles, `DataGridEditor`. Root `Grid` nhận
  `instance` (chính) hoặc `grid` (alias deprecated). Managed role/ARIA/ref được bảo vệ; user
  `className`/`style` merge; event handler chạy trước handler managed trừ khi `preventDefault()`.
- **Prebuilt Components:** `DataGrid` managed hoặc external instance (`<DataGrid instance={grid} />`;
  `grid` là alias deprecated), compose Base Components + hooks, không có engine/state riêng.
  Managed mode dùng `features`; `editable`/`clipboard`/`history` là alias tiện dụng, `features`
  explicit thắng khi cả hai được truyền.
- Không có subpath bắt buộc; mọi API import từ `@zealakit/datagrid-react`.
- Implementation module import trực tiếp module nội bộ, không import root barrel.
- `DataGrid` managed tự tạo/dispose instance; external mode không dispose instance do caller sở hữu.
  Hai mode loại trừ nhau ở kiểu props.

---

## 1. Vai trò package và ràng buộc build

- **Public package duy nhất:** `@zealakit/datagrid-react`, ESM, không runtime dependency.
- **React là peer dependency:** `^18.0.0 || ^19.0.0`.
- **Core được bundle** vào `dist/index.js`; Core là `devDependency`, không phải dependency.
- **React external:** build cấu hình external `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`.
- **Public declarations:** bundle thành một `dist/index.d.ts` bằng API Extractor; **không** được
  chứa import/path `@zealakit/datagrid-core` hay `packages/core`.
- `sideEffects: false`, `files: ["dist"]`, `main/module/types` trỏ `dist`.
- Build: `rslib build`; typecheck: `tsc --noEmit`.
- Kiểm chứng hiện tại: `dist/index.js` ~301 KB (~47.7 KB gzip), `dist/index.d.ts` ~82 KB
  (~15.4 KB gzip).

### Nguyên tắc adapter

1. Một `createDataGrid` trả về một wrapper `DataGrid` sở hữu **một** Core store.
2. Không re-export Core store/types; public types do adapter sở hữu.
3. Tạo instance **một lần** ngoài render; không provider/context.
4. `useSyncExternalStore`; snapshot phải stable/cached, không trả object mới mỗi lần.
5. Cell dùng `subscribeCell`; broad state cho toolbar/status.
6. Adapter sở hữu DOM/focus/IME/clipboard events/ARIA; Core sở hữu logic.

---

## 2. Tạo instance: `createDataGrid`

```ts
const grid = createDataGrid<TRow, TRowId, TColumnId>({
  rows,
  columns,
  getRowId: (row) => row.id,
  // optional:
  validateEdit,
  commitEdit,
  validateCellChange,
  commitCellChanges,
  history: { enabled: true, limit: 100 },
  sizing: {
    /* … */
  },
  headers: {
    /* … */
  },
  capabilities: {
    /* … */
  },
  isCellEditable: ({ row, rowId, columnId }) => true,
  cellActivationMode: "single-click", // hoặc "double-click"
  virtualization: { scrollToCell, focusTimeoutMs: 1000 },
});
```

### `DataGridOptions`

| Option               | Bắt buộc | Ý nghĩa                                         |
| -------------------- | -------- | ----------------------------------------------- |
| `rows`               | Có       | Mảng row do ứng dụng sở hữu                     |
| `columns`            | Có       | `DataGridColumn[]`                              |
| `getRowId`           | Có       | ID hàng ổn định/duy nhất                        |
| `validateEdit`       | Không    | Validate một edit (sync/async)                  |
| `commitEdit`         | Không    | Ghi một giá trị đã commit                       |
| `validateCellChange` | Không    | Validate từng cell cho paste                    |
| `commitCellChanges`  | Không    | Ghi batch atomic cho cut/paste/clear/undo/redo  |
| `history`            | Không    | `{ enabled?, limit?, recordCommittedValues? }`  |
| `virtualization`     | Không    | `{ scrollToCell?, focusTimeoutMs? }`            |
| `sizing`             | Không    | Kích thước, constraints, callback, auto-fit     |
| `headers`            | Không    | Cấu hình row/column header                      |
| `capabilities`       | Không    | `editable/selectable/rangeSelectable/clipboard` |
| `isCellEditable`     | Không    | Resolver theo cell                              |
| `cellActivationMode` | Không    | `"single-click"` (default) / `"double-click"`   |

### `DataGridColumn`

```ts
type DataGridColumn<TRow, TRowId, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => unknown;
  readonly component?: DataGridEditorComponent; // ưu tiên
  readonly editor?: DataGridEditorComponent; // deprecated alias
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly clipboardCodec?: DataGridClipboardCodec;
};
```

- Adapter map column definition sang Core column (id/getValue/min/max/codec).
- `component`/`editor` chỉ là metadata phía adapter; Core không biết editor.

### Vòng đời

- `createDataGrid` tạo store, focus manager, cache state/view, đăng ký internals vào `WeakMap`.
- Object trả về được `Object.freeze`.
- `grid.dispose()`:
  - `focus.clear()`;
  - clear view listeners;
  - `store.dispose()`;
  - `unregisterInternal(grid)`;
  - gọi dispose listeners (context menu, v.v.).
- Sau dispose, `getInternal` throw `"DataGrid instance is not registered or has already been disposed."`.
- **Không** tạo instance trong render; **không** dùng một instance cho hai nơi.

---

## 3. State, view và subscription

### 3.1 `DataGridState` (public)

```ts
type DataGridState = {
  activeCell: CellAddress | null;
  selectedCell: CellAddress | null;
  range: DataGridRange | null;
  editing: DataGridEditingSession | null;
  version: number;
};
```

Khác Core: public state **không** chứa rows/columns; dùng `getView()`/`useDataGridView`.

### 3.2 View

```ts
type DataGridView<TRow, TRowId, TColumnId> = {
  rows: readonly TRow[];
  columns: readonly DataGridColumn[];
  rowIds: readonly TRowId[];
  columnIds: readonly TColumnId[];
  version: number;
};
```

- `grid.rows` / `grid.columns` là getter live.
- `grid.getView()` trả snapshot ổn định, đổi khi `updateView`.
- `grid.subscribeView(listener)` chỉ notify view, không notify selection/draft.
- `updateView` cập nhật `rowsById`/`columnsById` của adapter, map core columns, publish view mới.
- Nếu cell đang focus bị remove hoặc bị clamp, adapter request focus cell mới/fallback.

### 3.3 `updateView`

```ts
const result = grid.updateView({ rows: visibleRows });
// { status, selection, editing, version }
```

- `rows`/`columns` optional; omitted giữ nguyên.
- Trùng ID → throw, không mutate.
- Selection: `preserved | clamped | cleared`.
- Editing: `preserved | cancelled`.
- Cells chỉ tăng data version khi `getValue` kết quả đổi (`Object.is`).
- Gọi `updateView` **trước** khi React render danh sách row/column mới. Render dữ liệu chưa apply
  là invalid by design (lookup theo ID).

### 3.4 Các hook subscription

| Hook                                      | Trả về                                                     | Ghi chú                          |
| ----------------------------------------- | ---------------------------------------------------------- | -------------------------------- |
| `useDataGridState(grid)`                  | `DataGridState`                                            | Broad state; dùng toolbar/status |
| `useDataGridSelection(grid)`              | `{activeCell, selectedCell, range}`                        | Không editing/version            |
| `useDataGridEditing(grid)`                | session hoặc null                                          |                                  |
| `useDataGridRange(grid)`                  | resolved range hoặc null                                   | Subscribe `subscribeRange`       |
| `useDataGridView(grid)`                   | `DataGridView`                                             | Chỉ view                         |
| `useDataGridCell(grid, cell)`             | `{active, selected, editing, editable, cellProps}`         | Granular                         |
| `useDataGridHistory(grid)`                | `{enabled, limit, canUndo, canRedo, undoDepth, redoDepth}` | State-only                       |
| `useDataGridSizing(grid)`                 | sizing state                                               |                                  |
| `useDataGridColumnSize(grid, id)`         | `{width, minWidth, maxWidth, resizing}`                    |                                  |
| `useDataGridRowSize(grid, id)`            | `{height, minHeight, maxHeight, resizing}`                 |                                  |
| `useDataGridResizeSession(grid)`          | session hoặc null                                          |                                  |
| `useDataGridHeaderConfig(grid)`           | header config                                              | Config cố định                   |
| `useDataGridAnnouncements(grid, options)` | `{regionProps, message, announce}`                         | Optional                         |
| `useDataGridFrozenLayout(grid, options)`  | style helpers                                              | Optional                         |

### 3.5 `useDataGridCell` — trọng tâm hiệu năng

- Tạo address bằng `createCellAddress(rowId, columnId)`.
- Subscribe `store.subscribeCell` + đọc `getCellVersion`.
- Snapshot gồm `active`, `selected` (selected cell **hoặc** trong range), `editing`, `editable`,
  `dataVersion`.
- Cache snapshot: nếu 5 giá trị không đổi → trả cùng object → React không rerender.
- `cellProps` gồm:
  - `id` (useId),
  - `data-data-grid-cell` (marker nội bộ),
  - `ref` đăng ký element với focus manager,
  - `role="gridcell"`,
  - `aria-selected`,
  - `aria-readonly` khi không editable,
  - `tabIndex=0` chỉ cho active cell, còn lại `-1`.
- Khi cell unmount và đang giữ focus → `queueMicrotask` gọi `focusFallback()` (container).

**Quy tắc:** trong cell không dùng `useDataGridState` (broad) — sẽ rerender toàn bộ khi selection
đổi.

---

## 4. Accessibility và focus model

### 4.1 `useDataGridContainer`

```ts
const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
```

- `role="grid"`.
- `tabIndex`:
  - `0` khi **chưa có active cell** và grid có cell → container là tab stop để vào grid;
  - `-1` khi đã có active cell hoặc grid rỗng → container là fallback lập trình.
- `aria-multiselectable="true"`.
- `aria-readonly` khi `capabilities.editable === false`.
- `aria-rowcount` / `aria-colcount` chỉ khi app truyền số hợp lệ (bao gồm header row/column).
- `ref` đăng ký container làm focus fallback.

### 4.2 Row/header props

```ts
<tr {...getDataGridRowProps({ rowIndex })} />
<th {...getDataGridColumnHeaderProps({ columnIndex })} />
```

- `rowIndex`/`columnIndex` là **1-based**; chỉ truyền khi app biết vị trí trong toàn grid.
- Không truyền → không phát index (không bịa).
- `role="row"` / `role="columnheader"`.

### 4.3 Focus model

- **Real DOM focus + roving tabindex**, không `aria-activedescendant`.
- Chỉ active cell có `tabIndex=0`.
- Container `tabIndex=-1` là fallback khi cell unmount hoặc chưa có active.
- Header: chỉ header đầu tiên mỗi trục có `tabIndex=0`; arrow di chuyển focus giữa header;
  Enter/Space chọn; Shift+Arrow resize 8px.
- Resize handle: `role="separator"`, `aria-orientation`, `aria-valuenow/min/max`, pointer-focusable
  nhưng **không** là tab stop.
- Không tự sinh `aria-label`; app truyền label cho grid/handle.
- Không tự thêm `aria-disabled`; read-only dùng `aria-readonly`.

### 4.4 Focus manager (nội bộ)

- Registry `Map<rowId, Map<columnId, Set<HTMLElement>>>` + `WeakMap<Element, cell>`.
- Hỗ trợ nhiều element cho cùng cell (duplicate/virtualized); dùng element connected cuối.
- `requestFocus(cell, reason)`:
  - nếu element đã mount → focus ngay;
  - nếu chưa → gọi `scrollToCell({cell, reason})` (nếu có), chờ element register;
  - pending **latest-request-wins**, chỉ settle khi vẫn là active cell;
  - timeout `focusTimeoutMs` (mặc định 1000ms), resolve false, **không** rollback active state.
- `focusFallback()` chỉ focus container nếu `document.activeElement` là body/null/html.
- Không steal focus từ target mới hơn.
- `getCellForElement` dùng cho pointer/auto-fit/context menu.

### 4.5 Virtualization

```ts
const grid = createDataGrid({
  // …
  virtualization: {
    scrollToCell: ({ cell, reason }) => reveal(cell),
    focusTimeoutMs: 1000,
  },
});
```

- Adapter **không** đo/không quản lý scroll container.
- `scrollToCell` chỉ gọi khi target chưa mount.
- Cell unmount không commit/cancel; Core session sống; remount editor khôi phục draft/focus.
- Không thêm virtualizer dependency; không thêm store active thứ hai.

---

## 5. Components API

Các component headless, render element do app chọn qua `as`.

```tsx
<Grid instance={grid} as="table" rowCount={rows.length + 1} columnCount={2} aria-label="People">
  <GridHeader as="thead">
    <GridHeaderRow as="tr" rowIndex={1}>
      <GridColumnHeader as="th" columnId="name" columnIndex={1}>
        Name
      </GridColumnHeader>
    </GridHeaderRow>
  </GridHeader>
  <GridBody as="tbody">
    {rows.map((row, index) => (
      <GridRow key={row.id} as="tr" rowId={row.id} rowIndex={index + 2}>
        <GridCell as="td" columnId="name" columnIndex={1}>
          {({ value, editing }) => (editing ? <GridEditor /> : String(value))}
        </GridCell>
      </GridRow>
    ))}
  </GridBody>
</Grid>;
```

### Danh sách component

| Component                                        | Vai trò                                                                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `Grid`                                           | Root; đăng ký container, keyboard bridge, pointer selection, clipboard events; nhận `keyboardOptions`, `onClipboardResult` |
| `GridHeader` / `GridHeaderRow` / `GridBody`      | Element wrappers (`thead`/`tr`/`tbody`)                                                                                    |
| `GridRow`                                        | `role="row"`, row context                                                                                                  |
| `GridCell`                                       | `role="gridcell"`, cell subscription, `customProps`, render function                                                       |
| `GridColumnHeader`                               | Header cơ bản (không selection/resize)                                                                                     |
| `GridSelectableColumnHeader`                     | Header có chọn cột + resize keyboard                                                                                       |
| `GridRowHeader`                                  | Row header + chọn hàng                                                                                                     |
| `GridCornerHeader`                               | Chọn toàn grid                                                                                                             |
| `GridColumnResizeHandle` / `GridRowResizeHandle` | Handle resize + keyboard + auto-fit                                                                                        |
| `GridEditor`                                     | Editor slot cho cell đang edit (đọc context)                                                                               |
| `DataGridEditor`                                 | Editor slot độc lập, nhận `grid` + `cell`                                                                                  |

### `GridCell`

- Render function nhận `GridCellRenderState`:
  `{ cell, rowId, columnId, row, column, value, active, selected, editing, editable, cellProps }`.
- `customProps` có thể là object hoặc function(state).
- Grid-managed keys luôn thắng: `role`, `id`, `tabIndex`, `aria-selected`, `aria-readonly`,
  `aria-colindex`, marker `data-data-grid-cell`.
- `className`/`style` merge; style grid-managed (vị trí/height) thắng conflict.
- `Grid` chỉ gắn keyboard/pointer/clipboard nếu capability tương ứng bật.

---

## 6. Editor contract

### 6.1 `DataGridEditor`

```tsx
<td {...cellProps}>
  {editing ? <DataGridEditor grid={grid} cell={{ rowId, columnId }} /> : value}
</td>;
```

- Chỉ render editor cho cell đang edit.
- Tự resolve `row`/`column` từ internals; nếu row/column không còn → render null.
- Đọc session, tạo `a11y`, truyền props.
- Khi commit/cancel thành công → request focus lại cell.

### 6.2 `DataGridEditorProps`

```ts
type DataGridEditorProps = {
  value: unknown; // draft
  initialValue: unknown;
  session: DataGridEditingSession;
  row: TRow;
  column: DataGridColumn;
  error: DataGridEditError | null;
  a11y: DataGridEditorA11y;
  setValue: (value: unknown) => void;
  commit: () => Promise<DataGridCommitResult | undefined>;
  cancel: () => DataGridCancelResult | undefined;
  registerFocusTarget: (element: HTMLElement | null) => void;
};
```

`a11y`:

```ts
{
  editorProps: {
    "aria-invalid": boolean,
    "aria-busy"?: true,
    "aria-describedby"?: string,
  },
  errorProps: { id: string; role: "alert" } | null,
}
```

### 6.3 Quy tắc editor

- Gọi `registerFocusTarget(inputRef.current)` khi mount; gọi lại khi focus vào popover/portal;
  `null` là no-op.
- Commit/cancel **tường minh**; không commit on blur/unmount.
- `stopPropagation` cho key editor tự xử lý; **để Tab đi qua** để commit-and-move hoạt động.
- IME: không `preventDefault` Enter khi `isComposing || keyCode === 229`.
- Không tự commit khi unmount do virtualization.
- Error message do app render; label/aria-label do app đặt.
- Custom editor thắng built-in editor (Simple API).

### 6.4 Ví dụ editor

```tsx
function TextEditor({
  value,
  a11y,
  error,
  setValue,
  commit,
  cancel,
  registerFocusTarget,
}: DataGridEditorProps<Person, number, string>) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    registerFocusTarget(ref.current);
    return () => registerFocusTarget(null);
  }, [registerFocusTarget]);

  return (
    <>
      <input
        {...a11y.editorProps}
        ref={ref}
        value={String(value ?? "")}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Tab") e.stopPropagation();
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
          if (e.key === "Enter") {
            e.preventDefault();
            void commit();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
      />
      {error && a11y.errorProps ? <span {...a11y.errorProps}>{String(error.cause)}</span> : null}
    </>
  );
}
```

---

## 7. Keyboard bridge

`useDataGridKeyboard(grid, options?)` trả `onKeyDown`.

### 7.1 Thứ tự xử lý

1. Bỏ qua event đã được bridge khác xử lý (marker Symbol trên native event).
2. **History shortcut trước:**
   - Ctrl/Cmd+Z = undo; Ctrl/Cmd+Shift+Z = redo; Ctrl+Y = redo.
   - Bỏ qua nếu `defaultPrevented`, target là editor, history không khả dụng, hoặc đang edit.
3. Nếu **chưa có active cell**, không edit, không composing/editor-claimed/modifier và key là
   Arrow/Enter/F2 → chọn cell đầu tiên, focus nó (grid entry).
4. Chuẩn hoá `KeyboardInput` (`isComposing`, `isPrintable`, `editorClaimsKey`).
5. `getKeyboardIntent` → quyết định `preventDefault`.
6. `handleKeyboardInput(store, input, { pageRowCount })`.
7. Áp focus theo result; gọi `onResult`, `onCommitBlocked`.

### 7.2 Options

```ts
useDataGridKeyboard(grid, {
  pageRowCount: visibleRowCount, // mặc định 10
  onResult: (result) => {
    /* navigated / ignored / noop / edit-started… */
  },
  onCommitBlocked: (commit) => {
    /* validation/commit fail, in-progress */
  },
});
```

### 7.3 Bảng phím (React)

Giống Core:

- Arrows, Shift+Arrows, Tab/Shift+Tab, Enter/Shift+Enter, F2, printable, Escape.
- Home/End; Ctrl/Cmd+Home/End; PageUp/PageDown; Shift variants.
- Ctrl/Cmd+Z/Shift+Z/Ctrl+Y (adapter).
- Header: arrows giữa header cùng trục; Enter/Space chọn; Shift+Arrow resize 8px.

**Tab không thoát grid** — tradeoff có chủ đích; app có thể cung cấp nút “exit grid”.

---

## 8. Pointer, range selection và activation mode

```ts
const { selectionProps } = useDataGridRangeSelection(grid);
<table {...gridProps} {...selectionProps} onKeyDown={onKeyDown} />;
```

- `selectionProps` gồm `onPointerDown` và `onDoubleClick`.
- `Grid` component tự gắn; nếu dùng hook thủ công, gắn cùng element với keyboard handler.

### 8.1 Hành vi

- Chỉ chuột trái/primary.
- Bỏ qua interactive descendants: `input`, `textarea`, `select`, `button`, `a`, `contenteditable`,
  `role=textbox`, `role=button`.
- Resolve cell qua element registry (stable ID), không qua index.
- Pointer down:
  - chọn cell / bắt đầu drag;
  - window listener `pointermove`/`pointerup`/`pointercancel` chỉ tồn tại trong drag;
  - cleanup khi up/cancel/unmount/new interaction;
  - `document.body.style.userSelect` được khôi phục.
- Drag chỉ bắt đầu khi pointer vào **cell khác**; click không move không tạo range.
- **Không auto-scroll** khi kéo ra ngoài viewport; app tự xử lý scroll.
- Range command throw khi đang edit → pointer guard bỏ qua.

### 8.2 `cellActivationMode`

| Mode                       | Hành vi                                                                           |
| -------------------------- | --------------------------------------------------------------------------------- |
| `"single-click"` (default) | Pointer down activate cell + bắt đầu range                                        |
| `"double-click"`           | Single click thường **inert**; native `dblclick` activate; keyboard vẫn hoạt động |

- `double-click` không mở editor; muốn edit dùng F2/Enter/type-to-edit/API.
- Shift+Click vẫn là range extension ngay (modifier tường minh).
- Drag trong double-click mode bắt đầu khi pointer vào cell khác; double-click không kết hợp drag.
- Mode cố định khi tạo instance.
- Dùng native browser dblclick timing; không timer/global listener.

---

## 9. Clipboard

### 9.1 Hook

```tsx
const { clipboardProps } = useDataGridClipboard(grid, {
  onResult: (result) => setStatus(result.status),
});

<table {...gridProps} {...clipboardProps} onKeyDown={onKeyDown} />;
```

- `clipboardProps`: `onCopy`, `onCut`, `onPaste`.
- Bỏ qua nếu `defaultPrevented` hoặc target là editor.
- Kiểm tra capability flag trước.
- Copy/cut: `clipboardData.setData("text/plain", text)` rồi `preventDefault`; cache typed data.
- Paste: đọc `text/plain`; nếu text khớp cache → dùng **typed data** đã cache (giữ number/boolean…);
  nếu không → parse TSV thành string cells.
- Không dùng `navigator.clipboard` trong hook này.
- Kết quả discriminated; lỗi có `reason` (`disabled`, `unavailable`, `no-selection`,
  `parse-failed`, `too-large`, `codec-failed`, `validation-failed`, `commit-failed`…).

### 9.2 Command API (toolbar/context menu)

```ts
const copied = grid.copySelection(); // sync
if (copied.status === "copied") await navigator.clipboard.writeText(copied.text);

const cut = await grid.cutSelection(); // copy + clear; trả text dù clear fail
const pasted = await grid.pasteText(tsv);
const cleared = await grid.clearSelectedCells();
```

- `copySelection` sync; các lệnh khác async (chờ batch callback).
- Adapter **không** ghi system clipboard; caller quyết định.
- `cutSelection` trả `text` ngay cả khi clear fail để caller vẫn có payload.

### 9.3 Codec theo cột

```ts
{
  id: "salary",
  getValue: (row) => row.salary,
  clipboardCodec: {
    serialize: (value) => String(value),
    parse: (text) => Number(text),
  },
}
```

- `serialize` chỉ ảnh hưởng text copy/cut; cache nội bộ giữ raw value.
- `parse` chạy trên text external **trước** validate/commit.
- Empty cell không parse.
- Serialize throw/không trả string → `codec-failed`, không tạo payload.
- Parse throw → toàn bộ paste fail, không ghi một phần.
- Parsed value vẫn qua `validateCellChange` + batch.

---

## 10. History

```ts
const grid = createDataGrid({ /* … */ history: { enabled: true, limit: 100 } });
const { canUndo, canRedo, undoDepth, redoDepth } = useDataGridHistory(grid);
```

- Shortcut đã nằm trong `useDataGridKeyboard`.
- Execution trên instance: `await grid.undo()`, `await grid.redo()`, `grid.clearHistory()`.
- Một edit/cut/paste/clear thành công = một operation.
- Fail/no-op/cancel không record.
- Undo/redo qua `commitCellChanges`, không revalidate; conflict → `conflict`, không ghi đè.
- Simple API tự bật `recordCommittedValues` để hỗ trợ immutable React updates.

---

## 11. Context menu (optional, headless)

```tsx
const contextMenu = useDataGridContextMenu(grid, {
  actions: [
    { id: "inspect", label: "Inspect cell", order: 200, onSelect: ({ cell }) => inspect(cell) },
  ],
});

<Grid instance={grid} {...contextMenu.contextMenuProps}>
  {/* … */}
</Grid>;

{
  contextMenu.state ? (
    <div
      role="menu"
      style={{ position: "fixed", left: contextMenu.state.clientX, top: contextMenu.state.clientY }}
    >
      {contextMenu.actions.map((action) => (
        <button
          key={action.id}
          role="menuitem"
          disabled={action.disabled}
          onClick={() => void contextMenu.execute(action.id)}
        >
          {action.label}
        </button>
      ))}
    </div>
  ) : null;
}
```

### 11.1 Built-in actions

| ID           | Label          | Group     | Order | Điều kiện                                                   |
| ------------ | -------------- | --------- | ----- | ----------------------------------------------------------- |
| `copy`       | Copy           | clipboard | 10    | clipboard.copy + có `navigator.clipboard.writeText`         |
| `paste`      | Paste          | clipboard | 20    | clipboard.paste + editable + target editable + `readText`   |
| `cut`        | Cut            | clipboard | 30    | clipboard.cut + editable + selection editable + `writeText` |
| `clear`      | Clear contents | clipboard | 40    | editable + selection editable                               |
| `select-all` | Select all     | selection | 100   | selectable + rangeSelectable                                |

- Built-in IDs reserved.
- Custom action mặc định order 200; sort theo `order` rồi `id` ổn định.
- `hidden` bị loại; `disabled` chặn execute.
- Duplicate custom ID: first custom wins; built-in luôn thắng.
- `execute`:
  - đóng menu trước khi chạy;
  - guard concurrent (`busy`);
  - trả `success | failed | unavailable` (`closed`, `disabled`, `unknown`, `busy`);
  - `select-all` focus lại active cell sau khi chạy.
- `close({ restoreFocus: false })` để không steal focus khỏi outside-click target.
- Right-click ngoài range → chọn cell; trong range → giữ range.
- Right-click không mở editor; bỏ qua editor/interactive/resize handle/header/
  `[data-context-menu-ignore]`.
- `shouldOpen` có thể opt out.
- Menu UI/CSS/positioning/keyboard/Escape/outside-click do app sở hữu.

### 11.2 System clipboard

- Built-in copy/cut dùng `grid.copySelection()` rồi `navigator.clipboard.writeText`.
- Paste dùng `navigator.clipboard.readText()` rồi `grid.pasteText(text, cell)`.
- Cut: copy → write clipboard thành công → clear source (một history operation); nếu write fail,
  dữ liệu nguồn còn nguyên.
- Permission fail → `failed` result, không partial mutation.

---

## 12. Announcements (live region)

```tsx
const { regionProps, message, announce } = useDataGridAnnouncements(grid, {
  politeness: "polite", // hoặc "assertive"
  clearDelayMs: 1000,
  rangeDelayMs: 150,
  format: (event) => (event.type === "active-cell" ? "Cell selected" : undefined),
});

<div {...regionProps} className="sr-only">
  {message}
</div>;
```

- `regionProps`: `role="status"`, `aria-live`, `aria-atomic`.
- Event types: `active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`,
  `clipboard`, `clear`, `history`.
- Default message dùng ID/vị trí (`Row 1, column name`), không bịa label.
- Deduped; clear sau `clearDelayMs` để có thể announce lại.
- Range updates debounce `rangeDelayMs`.
- `format` trả `undefined`/null → dùng default; `announce("...")` cho custom.
- `edit-end` generic vì commit/cancel result không nằm trong state snapshot.

---

## 13. Frozen layout (optional)

```ts
const layout = useDataGridFrozenLayout(grid, { frozenRows: 1, frozenColumns: 2 });

<tr style={layout.getRowStyle(row.id)}>
  <td style={layout.getCellStyle({ rowId, columnId })} />
</tr>
```

- Trả style `position: sticky` cho row/cell/header/corner.
- Offset theo `columnHeaderHeight` và `rowHeaderWidth` từ header config.
- z-index: frozen row 2, frozen column 3, intersection 4, header row 6, frozen header cell 7,
  corner 8.
- Counts clamp theo view hiện tại; hook subscribe view + sizing.
- App sở hữu scroll container, stacking context, CSS, virtualization.
- Không thay đổi selection/navigation Core.
- Giả định một header row; row-header gutter không được mô hình hoá đầy đủ.

---

## 14. Sizing, resize và auto-fit

### 14.1 Options

```ts
const grid = createDataGrid({
  // …
  sizing: {
    defaultColumnWidth: 160,
    defaultRowHeight: 36,
    minimumColumnWidth: 48,
    maximumColumnWidth: 1200,
    minimumRowHeight: 24,
    maximumRowHeight: 600,
    columnWidths: new Map([["name", 220]]),
    rowHeights: new Map([[1, 48]]),
    rowSizing: (row) => ({ minHeight: row.wrap ? 64 : 32 }),
    onColumnWidthsChange: (widths) => persist(widths),
    onRowHeightsChange: (heights) => persist(heights),
    autoFit: { measureColumn, measureRow },
  },
});
```

### 14.2 API & hooks

```ts
grid.getColumnSize("name"); // { width, minWidth, maxWidth } | null
grid.getRowSize(row.id); // { height, minHeight, maxHeight } | null
grid.setColumnWidth("name", 220);
grid.setRowHeight(row.id, 52);
grid.resetColumnWidth("name");
grid.resetRowHeight(row.id);
```

- `useDataGridColumnSize` / `useDataGridRowSize` subscribe một dimension.
- `useDataGridColumnResize` / `useDataGridRowResize` trả handle props + session.
- `useDataGridSizing` trả snapshot toàn bộ.
- Handle: pointer drag + keyboard; min/max clamp.
- Focused header: Shift+Arrow resize 8px.
- Resize không vào history, không đổi selection, không commit editor.
- Sizing giữ theo ID khi reorder; ID remove bị prune; ID mới dùng default.

### 14.3 Auto-fit

- Double-click boundary của column/row resize handle.
- Đo DOM đang mount (header/cell), gồm padding + border; fallback minimum.
- `sizing.autoFit.measureColumn({columnId, elements})` / `measureRow({rowId, elements})` cho
  virtualized/full-data; trả `undefined` → dùng DOM; giá trị invalid/throw → giữ size cũ.
- Áp dụng qua sizing command → constraints/snapshot vẫn là source of truth.
- Lần auto-fit thứ hai ra cùng size → không notify.
- Chỉ native double-click; không timer; không auto-size liên tục.
- Handle xử lý event trước header/cell activation.

---

## 15. Headers

```ts
const grid = createDataGrid({
  // …
  headers: {
    showRowHeaders: true,
    showColumnHeaders: true,
    showCornerHeader: true,
    rowHeaderWidth: 48,
    columnHeaderHeight: 30,
  },
});
```

Hooks:

- `useDataGridHeaderConfig(grid)` → config.
- `useDataGridRowHeader(grid, rowId)` → `{ row, rowId, label, selected, headerProps }`.
- `useDataGridColumnHeader(grid, columnId)` → `{ column, columnId, label, selected, headerProps }`.
- `useDataGridCornerHeader(grid)` → `{ selected, headerProps }`.
- `getDataGridColumnLabel(columnIndex)` → `A`, `B`, …, `AA`.

`headerProps` gồm role, `aria-selected`, `tabIndex` (first header 0), data attributes, pointer
selection, keyboard selection/resize.

- Click header chọn cả hàng/cột (range full-axis).
- Drag header mở rộng selection theo hàng/cột.
- Enter/Space chọn; Shift+Arrow resize.
- Corner header chọn tất cả.

---

## 16. Simple API — `<DataGrid>` managed

### 16.1 Mục tiêu

Giảm boilerplate cho trường hợp phổ biến, **tái sử dụng nguyên** Advanced instance, Components API,
editor slot, selection, clipboard, history, sizing. Không phải implementation thứ hai.

### 16.2 Ví dụ đầy đủ

```tsx
type User = {
  id: string;
  name: string;
  age: number;
  status: "active" | "inactive";
  joined: string;
};

const columns = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "age", header: "Age", accessorKey: "age", type: "number", editable: true },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    type: "select",
    options: ["active", "inactive"] as const,
    editable: true,
  },
  { id: "joined", header: "Joined", accessorKey: "joined", type: "date", editable: true },
] satisfies DataGridColumns<User>;

<DataGrid
  rows={users}
  columns={columns}
  getRowId={(row) => row.id}
  features={{
    selection: "range",
    clipboard: true,
    history: true,
    columnResizing: true,
    rowResizing: false,
  }}
  onCellChange={(change) => saveOne(change)}
  onCellsChange={(changes) => saveBatch(changes)}
  onGridReady={(grid) => {
    /* Advanced instance */
  }}
  defaultActiveCell="first"
  emptyState="No users"
/>;
```

### 16.3 Column types

| `type`    | Display mặc định | Editor mặc định          | Value contract      |
| --------- | ---------------- | ------------------------ | ------------------- |
| `text`    | String           | Text input               | `string`            |
| `number`  | String           | Numeric input            | `number` hữu hạn    |
| `select`  | Option label     | Native select            | actual option value |
| `date`    | ISO string       | Date input               | `YYYY-MM-DD` string |
| `boolean` | Yes/No           | Checkbox                 | `boolean`           |
| `custom`  | String fallback  | Custom `editor` bắt buộc | bất kỳ              |

- `options` có thể là value hoặc `{ value, label, disabled? }`.
- `date` không convert timezone; `Date` object cần custom formatter/editor.
- `type` mặc định: `select` nếu có `options`, ngược lại `text`.
- `header` mặc định = humanize column id (`firstName` → `First Name`).
- **`editable` mặc định là false/undefined** trong Simple API. Muốn sửa phải đặt `editable: true`
  (hoặc function). Advanced API thì ngược lại: cell editable theo capability, trừ khi resolver chặn.
- `editable: true` mà không có editor (custom type) → throw khi resolve columns.

### 16.4 Column customization fields

| Field                     | Tác dụng                                                          |
| ------------------------- | ----------------------------------------------------------------- |
| `header`                  | ReactNode hoặc function `{column, columnIndex}`                   |
| `width/minWidth/maxWidth` | Kích thước ban đầu/constraint                                     |
| `editable`                | `boolean` hoặc function `{row, columnId}`                         |
| `formatValue(value, row)` | Format hiển thị                                                   |
| `cell(context)`           | Render body                                                       |
| `cellProps`               | Object/function attr an toàn; grid-managed keys bị loại           |
| `headerProps`             | Object/function attr an toàn; event handler bị loại               |
| `editor`                  | Custom editor (typed value)                                       |
| `validate(context)`       | `boolean`, `string`, hoặc `{valid}`; chạy sau built-in validation |
| `options`                 | Select options                                                    |
| `clipboardCodec`          | Override codec mặc định                                           |
| `meta`                    | Metadata ứng dụng; grid không đọc                                 |

### 16.5 Feature flags

| Feature          | Default                                | Điều kiện                                              |
| ---------------- | -------------------------------------- | ------------------------------------------------------ |
| `selection`      | `"cell"`                               | `false`, `"cell"`, hoặc `"range"`                      |
| `editing`        | `true` nếu có editable column + writer | Cần `onCellChange` hoặc `onCellsChange`                |
| `clipboard`      | `false`                                | Cần selection; cut/paste cần editing + `onCellsChange` |
| `history`        | `false`                                | Cần `onCellsChange`; `limit <= 0` tắt                  |
| `columnResizing` | `false`                                | Dùng sizing API                                        |
| `rowResizing`    | `false`                                | Tự bật row headers                                     |
| `rowHeaders`     | `false` (hoặc do rowResizing)          |                                                        |

Feature resolution:

- `editing = requested && hasEditableColumns && (singleWriter || batchWriter)`.
- `clipboard.copy = requested.copy && selectionEnabled`.
- `clipboard.cut/paste = requested && selectionEnabled && editing && batchWriter`.
- `history = requested && batchWriter && limit > 0`; thêm `recordCommittedValues: true`.
- Presentation-only (`columnResizing`, `rowResizing`, `rowHeaders`) không tạo instance mới.
- Capability-affecting features tạo **signature**; đổi signature → recreate instance khi không edit.

### 16.6 Lifecycle & recreation

- Một instance cho mỗi `<DataGrid>` mounted.
- Rows/columns đổi → `updateView`, không recreate.
- Nếu đang edit khi rows/columns đổi → **defer** đến khi session đóng; không cancel implicit.
- Capability signature đổi:
  - nếu đang edit → đợi commit/cancel;
  - tạo instance mới, cố restore selection/range nếu ID còn;
  - history không migrate.
- Strict Mode: cleanup/setup giữ instance hiện tại; dispose chỉ khi unmount thật hoặc instance bị
  thay.
- `onGridReady` gọi một lần cho mỗi instance.
- `defaultActiveCell` chỉ áp dụng một lần; `"first"` chọn cell đầu tiên.
- `onCellChange` cho edit đơn; `onCellsChange` cho batch. Nếu chỉ có single writer:
  editing hoạt động, nhưng cut/paste/history cần batch writer.

### 16.7 Table props và quyền override

- Grid quản lý: `role`, `tabIndex`, `aria-rowcount`, `aria-colcount`, `aria-multiselectable`,
  `aria-readonly`.
- App có thể truyền `aria-label`, `aria-describedby`, `className`, `style`, `id`, `data-*`,
  event handler root.
- Các prop bị TypeScript loại và runtime xoá khỏi table.
- `rowProps` cho `<tr>`; `getRowHeader` thay nội dung label (element/selection/resize vẫn do grid).
- `cellProps`/`headerProps` merge nhưng grid-managed identity/ARIA/tabIndex/ref luôn thắng.
- Custom editor thắng built-in; giữ nguyên draft/validation/commit/focus/error contract.

### 16.8 Giới hạn Simple API

- Không có toolbar/context-menu UI mặc định.
- Render **toàn bộ** rows nhận vào; không có virtualizer/windowing prop.
- Không tự sort/filter; app tính rows rồi truyền xuống.
- `date` chỉ ISO string.
- Computed `getValue` column render value là `unknown`.
- Batch feature cần `onCellsChange`.
- Capability change recreate instance; history không migrate.
- CSS class mặc định (`data-grid-simple__*`) nhưng package **không ship CSS**; app tự style.

---

## 17. API reference (tóm tắt)

### 17.1 `DataGrid` instance

| Nhóm             | Method                                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State            | `getState`, `subscribe`, `subscribeCell`                                                                                                                                           |
| Capability       | `getCapabilities`, `getCellActivationMode`, `isCellEditable`                                                                                                                       |
| View             | `getView`, `subscribeView`, `updateView`, `rows`, `columns`                                                                                                                        |
| Selection        | `selectCell`, `getRange`, `setRange`, `extendRange`, `replaceRange`, `collapseRange`, `clearRange`, `isCellInRange`                                                                |
| Editing          | `beginEdit`, `updateDraft`, `commitEdit`, `cancelEdit`                                                                                                                             |
| Header selection | `selectRow`, `selectRows`, `selectColumn`, `selectColumns`, `selectAll`, `isRowSelected`, `isColumnSelected`, `isAllSelected`, `subscribeRowSelection`, `subscribeColumnSelection` |
| Headers          | `getHeaderConfig`, `getRowHeaderLabel`, `getColumnHeaderLabel`                                                                                                                     |
| Sizing           | `getSizingState`, `getColumnWidth`, `getRowHeight`, `getColumnSize`, `getRowSize`, các `*Resize`, `set*`, `reset*`, `subscribe*Size`, `subscribeSizing`                            |
| Clipboard        | `copySelection`, `cutSelection`, `pasteText`, `clearSelectedCells`                                                                                                                 |
| History          | `undo`, `redo`, `clearHistory`                                                                                                                                                     |
| Lifecycle        | `dispose`                                                                                                                                                                          |

> Lưu ý: `getCellVersion` tồn tại trên Core store, không nằm trong type public `DataGrid` React;
> adapter dùng nội bộ cho `useDataGridCell`.

### 17.2 Hooks

| Hook                                                     | Kết quả                                              |
| -------------------------------------------------------- | ---------------------------------------------------- |
| `useDataGridState`                                       | state broad                                          |
| `useDataGridSelection`                                   | selection                                            |
| `useDataGridEditing`                                     | session                                              |
| `useDataGridRange`                                       | resolved range                                       |
| `useDataGridView`                                        | view                                                 |
| `useDataGridCell`                                        | cell state + props                                   |
| `useDataGridKeyboard`                                    | `onKeyDown`                                          |
| `useDataGridRangeSelection`                              | `{selectionProps}`                                   |
| `useDataGridClipboard`                                   | `{clipboardProps}`                                   |
| `useDataGridHistory`                                     | history state                                        |
| `useDataGridSizing`                                      | sizing state                                         |
| `useDataGridColumnSize` / `RowSize`                      | size                                                 |
| `useDataGridColumnResize` / `RowResize`                  | handle props                                         |
| `useDataGridResizeSession`                               | session                                              |
| `useDataGridHeaderConfig`                                | config                                               |
| `useDataGridRowHeader` / `ColumnHeader` / `CornerHeader` | header state + props                                 |
| `useDataGridAnnouncements`                               | `{regionProps, message, announce}`                   |
| `useDataGridFrozenLayout`                                | style helpers                                        |
| `useDataGridContextMenu`                                 | `{state, actions, contextMenuProps, close, execute}` |

### 17.3 Components

`Grid`, `GridHeader`, `GridHeaderRow`, `GridBody`, `GridRow`, `GridCell`, `GridColumnHeader`,
`GridSelectableColumnHeader`, `GridRowHeader`, `GridCornerHeader`, `GridEditor`,
`GridColumnResizeHandle`, `GridRowResizeHandle`, `DataGridEditor`.

### 17.4 Result unions (nhóm chính)

**Editing**

```ts
// commit
"committed" |
  "unchanged" |
  "validation-failed" |
  "commit-failed" |
  "invalid-session" |
  "superseded" |
  "commit-in-progress" |
  "not-editable";

// begin
"started" | "session-active" | "invalid-cell" | "not-editable";

// update draft
"updated" | "unchanged" | "invalid-session" | "commit-in-progress" | "not-editable";

// cancel
"cancelled" | "invalid-session" | "commit-in-progress";
```

**Clipboard**

```ts
// copy
"copied" | "no-selection" | "disabled" | "codec-failed";

// cut (public adapter)
"cut" | "unchanged" | "failed";
// failed.reason: "no-selection" | "not-configured" | "editing-active" | "disabled" |
// "not-editable" | "codec-failed" | "commit-failed" | "stale" | "in-progress" |
// "duplicate" | "invalid-plan" | …

// paste (public adapter)
"pasted" | "unchanged" | "failed";
// failed.reason tương tự + "parse-failed" | "too-large" | "no-data" |
// "validation-failed" | "invalid-target"

// clear
"cleared" | "unchanged" | "failed";
```

**History**

```ts
"undone" |
  "redone" |
  "empty" |
  "disabled" |
  "editing-active" |
  "in-progress" |
  "not-configured" |
  "conflict" |
  "invalid-cell" |
  "commit-failed" |
  "not-editable";
```

**Keyboard**

```ts
"ignored" |
  "noop" |
  "navigated" |
  "range-extended" |
  "edit-started" |
  "edit-cancelled" |
  "commit-completed" |
  "commit-blocked";
```

---

## 18. Recipes

### 18.1 Advanced grid tối thiểu

```tsx
const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

function Cell({ row, column }) {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId: column.id });
  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

function GridView() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, {
    rowCount: rows.length + 1,
    columnCount: columns.length,
  });
  return (
    <table {...gridProps} onKeyDown={onKeyDown} aria-label="People">
      <thead>
        <tr>
          {columns.map((c, i) => (
            <th key={c.id} {...getDataGridColumnHeaderProps({ columnIndex: i + 1 })}>
              {c.id}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id} {...getDataGridRowProps({ rowIndex: i + 2 })}>
            {columns.map((c) => (
              <Cell key={c.id} row={r} column={c} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

### 18.2 Controlled data + `updateView`

```tsx
function applyChange(change) {
  setRows((current) =>
    current.map((row) =>
      row.id === change.cell.rowId ? { ...row, [change.cell.columnId]: change.value } : row,
    ),
  );
}

const grid = createDataGrid({
  rows,
  columns,
  getRowId: (row) => row.id,
  commitEdit: applyChange,
  commitCellChanges: (changes) => setRows((current) => changes.reduce(applyOne, current)),
});

// khi rows đổi:
useEffect(() => {
  grid.updateView({ rows });
}, [rows, grid]);
```

Với Simple API, việc `updateView` do component tự làm sau khi session đóng.

### 18.3 Chỉ một số ô được sửa

```ts
createDataGrid({
  // …
  capabilities: { editable: true },
  isCellEditable: ({ row, columnId }) => row.locked !== true && columnId !== "createdAt",
});
```

### 18.4 Read-only nhưng vẫn copy

```ts
createDataGrid({
  // …
  capabilities: { editable: false, clipboard: { copy: true, cut: false, paste: false } },
});
```

### 18.5 Virtualized grid

```tsx
const grid = createDataGrid({
  // …
  virtualization: {
    scrollToCell: ({ cell }) => virtualizer.scrollToIndex(rowIndex(cell.rowId)),
  },
});

// render window
const items = virtualizer.getVirtualItems();
// mỗi cell vẫn dùng useDataGridCell(grid, {rowId, columnId})
```

### 18.6 Context menu + clipboard

```tsx
const menu = useDataGridContextMenu(grid, {
  actions: [{ id: "inspect", label: "Inspect", onSelect: ({ cell }) => inspect(cell) }],
});
<Grid instance={grid} {...menu.contextMenuProps} />;
{
  menu.state && (
    <MyMenu state={menu.state} actions={menu.actions} execute={menu.execute} close={menu.close} />
  );
}
```

### 18.7 Announcements

```tsx
const { regionProps, message } = useDataGridAnnouncements(grid, {
  format: (e) => (e.type === "clipboard" ? "Clipboard updated" : undefined),
});
<div {...regionProps} className="sr-only">
  {message}
</div>;
```

### 18.8 Frozen header + cột đầu

```ts
const layout = useDataGridFrozenLayout(grid, { frozenRows: 1, frozenColumns: 1 });
```

Gắn style tương ứng; app tự đặt background/z-index cho cell để không bị “xuyên”.

---

## 19. Lỗi thường gặp

| Triệu chứng                        | Nguyên nhân                                                                |
| ---------------------------------- | -------------------------------------------------------------------------- |
| Mất selection sau filter/sort      | Re-key row bằng index; dùng `getRowId` ổn định                             |
| Grid rerender mỗi keystroke        | Dùng `useDataGridState` trong cell; chuyển sang `useDataGridCell`          |
| Editor đóng nhưng không lưu        | Thiếu `commitEdit`/`onCellChange` hoặc callback không ghi dữ liệu          |
| Escape đóng cả dialog              | Editor không `stopPropagation`                                             |
| Tab nhảy ra ngoài grid             | Editor `preventDefault` Tab; phải để Tab đi qua                            |
| Paste không làm gì                 | Thiếu `commitCellChanges`/`onCellsChange`                                  |
| Hai grid giành focus               | Một instance render ở hai nơi; tạo một instance/screen                     |
| Cell không cập nhật sau paste/undo | Dùng broad state hoặc thiếu dataVersion; kiểm tra hook/snapshot            |
| `updateView` không có tác dụng     | Gọi sau khi render rows mới, hoặc truyền cùng reference                    |
| Simple grid không edit được        | Cột chưa `editable: true` hoặc thiếu writer                                |
| Simple cut/paste không chạy        | Thiếu `onCellsChange` hoặc `features.clipboard`                            |
| Context menu Paste bị disabled     | Thiếu `navigator.clipboard.readText`/permission hoặc target không editable |

---

## 20. Kiểm tra build/declaration

```bash
pnpm --filter @zealakit/datagrid-react build
pnpm validate:package
grep -R "@zealakit/datagrid-core" packages/react/dist --include='*.d.ts'   # phải rỗng
grep -n 'from "react"' packages/react/dist/index.js                       # phải có
```

`validate-package.ts` kiểm:

- Core/Vue/Svelte private; React publishable.
- `files: ["dist"]`, exports/types/main/module đúng.
- không dependencies; React peer đúng range.
- declaration không chứa Core path.
- runtime không import Core path, có `react` + `react/jsx-runtime`.
- `pnpm pack --dry-run` có `dist/index.d.ts`, `dist/index.js`, LICENSE, README, package.json;
  không có `src/`, test, vitest.

---

## 21. Đọc tiếp

- Core internals: [`02-kien-truc-core.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/02-kien-truc-core.md)
- Testing/benchmark/release/FAQ: [`04-van-hanh-va-release.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/04-van-hanh-va-release.md)
