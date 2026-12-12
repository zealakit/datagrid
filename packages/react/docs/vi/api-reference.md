# API Reference

[English](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) · **Tiếng Việt** · [中文](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/cn/api-reference.md)

[Giới thiệu](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) · [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/hooks-and-functions.md) · [Ví dụ](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/vi/examples.md) · **API Reference**

Đây là API reference cho React adapter của Zealakit Data Grid (Zealagrid). Mọi symbol trên trang này
được export từ `@zealakit/datagrid-react`. Package root là entry point công khai duy nhất.

## Tùy chọn `createDataGrid`

```ts
const grid = createDataGrid({
  rows,
  columns,
  getRowId,
});
```

| Option               | Mô tả                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `rows`               | Dữ liệu hàng do ứng dụng sở hữu.                                                               |
| `columns`            | Định nghĩa cột của adapter với `id` và `getValue` (kèm component, sizing và clipboard option). |
| `getRowId`           | Identity hàng ổn định, duy nhất.                                                               |
| `validateEdit`       | Validate một edit; sync hoặc async.                                                            |
| `commitEdit`         | Ghi một giá trị đã commit vào dữ liệu ứng dụng; sync hoặc async.                               |
| `validateCellChange` | Validate từng cell cho thao tác paste.                                                         |
| `commitCellChanges`  | Batch writer atomic cho cut, paste, clear, undo, redo.                                         |
| `history`            | `{ enabled?: boolean; limit?: number }`.                                                       |
| `sizing`             | Size, constraint, resize callback và auto-fit measurement hook tuỳ chọn.                       |
| `headers`            | Hiển thị header, width và label.                                                               |
| `capabilities`       | `{ editable?, selectable?, rangeSelectable?, clipboard? }`.                                    |
| `cellActivationMode` | `"single-click"` (mặc định) hoặc `"double-click"`.                                             |
| `isCellEditable`     | Resolver editability theo cell.                                                                |
| `virtualization`     | `{ scrollToCell?, focusTimeoutMs? }` cho virtual window do ứng dụng quản lý.                   |

## Instance methods

### State và view

| Member                            | Mô tả                                            |
| --------------------------------- | ------------------------------------------------ |
| `getState()`                      | Snapshot active/selected/range/editing hiện tại. |
| `subscribe(listener)`             | Subscription state rộng.                         |
| `subscribeCell(cell, listener)`   | Subscription granular cho cell.                  |
| `getCapabilities()`               | Capability flags đã resolve.                     |
| `getCellActivationMode()`         | Activation mode đã cấu hình.                     |
| `isCellEditable(cell)`            | Editability hiện tại của cell.                   |
| `getView()`                       | Rows, columns, ID và version hiện tại.           |
| `subscribeView(listener)`         | Subscription view.                               |
| `updateView({ rows?, columns? })` | Cập nhật row/column view atomic.                 |
| `rows` / `columns`                | Getter view hiện tại.                            |

### Selection và range

`selectCell(cell | null)`, `getRange()`, `setRange(anchor, focus)`, `extendRange(cell)`,
`replaceRange(range)`, `collapseRange()`, `clearRange()`, `isCellInRange(cell)`,
`selectRow(rowId)`, `selectRows(anchorRowId, focusRowId)`, `selectColumn(columnId)`,
`selectColumns(anchorColumnId, focusColumnId)`, `selectAll()`, `isRowSelected(rowId)`,
`isColumnSelected(columnId)`, `isAllSelected()`, `subscribeRowSelection(rowId, listener)`,
`subscribeColumnSelection(columnId, listener)`.

Range command throw khi editing session đang hoạt động. Range dùng cell ID ổn định.

### Editing

`beginEdit(cell, options?)`, `updateDraft(sessionId, value)`, `commitEdit(sessionId)`,
`cancelEdit(sessionId)`.

Kết quả editing là discriminated union. Validation chạy trước commit; kết quả async được guard bằng
session ID và draft revision. Commit no-op đóng session mà không ghi.

### Header và sizing

`getHeaderConfig()`, `getRowHeaderLabel(rowId)`, `getColumnHeaderLabel(columnId)`.

Sizing: `getSizingState()`, `getColumnWidth(columnId)`, `getRowHeight(rowId)`,
`getColumnSize(columnId)`, `getRowSize(rowId)`, `setColumnWidth(columnId, width)`,
`setRowHeight(rowId, height)`, `resetColumnWidth(columnId)`, `resetRowHeight(rowId)`,
`startColumnResize`, `updateColumnResize`, `commitColumnResize`, `cancelColumnResize`,
`startRowResize`, `updateRowResize`, `commitRowResize`, `cancelRowResize`, `subscribeSizing`,
`subscribeColumnSize`, `subscribeRowSize`.

### Clipboard và history

`copySelection()` trả kết quả đồng bộ (`copied`, `no-selection` hoặc `failed`).
`cutSelection()`, `pasteText(text)` và `clearSelectedCells()` resolve sau batch callback của ứng dụng.
Clipboard dùng text TSV; ứng dụng sở hữu việc mutate rows.

`undo()`, `redo()`, `clearHistory()` dùng history hiện có. Undo/redo áp batch nghịch qua
`commitCellChanges`, chỉ di chuyển stack sau khi thành công và kiểm tra conflict current value. Không
validate lại. History chỉ lưu previous/new value của cell bị ảnh hưởng.

### Lifecycle

`dispose()` xoá focus, subscription, history và internal registry. Chỉ owner của instance nên dispose.

## Editor contract

Custom editor nhận `DataGridEditorProps`:

| Field                    | Mô tả                                                |
| ------------------------ | ---------------------------------------------------- |
| `value` / `initialValue` | Draft hiện tại và giá trị ban đầu.                   |
| `session`                | Identity và state của editing session.               |
| `row` / `column`         | Application row và column definition hiện tại.       |
| `error`                  | Lỗi validation/commit nếu có.                        |
| `a11y`                   | `editorProps` và `errorProps` cho markup accessible. |
| `setValue`               | Cập nhật draft.                                      |
| `commit` / `cancel`      | Hoàn tất tường minh.                                 |
| `registerFocusTarget`    | Đăng ký element nhận focus; hỗ trợ portal/popover.   |

Editor phải gọi `commit` hoặc `cancel` tường minh. Không commit khi blur, unmount hoặc scroll. Giữ Tab
cho grid navigation; chỉ stop propagation với phím editor xử lý. `a11y.editorProps` cung cấp quan hệ
invalid/busy/describedby; label và error text do ứng dụng sở hữu.

`useDataGridEditorFocusTarget(ref, registerFocusTarget)` đăng ký editor/portal element.
`useDataGridEditorKeyboard({ commit, cancel, onKeyDown? })` trả về handler IME-safe: Tab cho grid,
Enter commit, Escape cancel.

## Tùy chọn tương tác Prebuilt

`DataGrid` nhận hai object opt-in:

- `editingBehavior`: `startOnDoubleClick` và `dismiss.outsideClick` / `dismiss.cellClick` với
  `"none" | "commit" | "cancel"`. `cellClick: "commit"` chỉ đổi selection sau commit thành công.
  Element có `data-datagrid-editor` được miễn dismiss; `isExempt` mở rộng cho portal. Form control
  cấp trang (ví dụ ô search toolbar) không được miễn. Không commit khi scroll/unmount.
- `contextMenu`: label, actions, shouldOpen, callback và `render` bắt buộc. Adapter quản lý mở bằng
  chuột/bàn phím (Shift+F10 / ContextMenu), positioning, focus, outside dismissal, capability,
  built-in action và execute; ứng dụng render nội dung menu và spread `getItemProps(action)`.

## Frozen layout helpers

`useDataGridFrozenLayout(grid, options)` hỗ trợ custom markup; Prebuilt `frozenLayout` dùng lại helper
này. Options gồm `frozenRows`, `frozenColumns` (id/index), `rowHeaderWidth`, `columnHeaderHeight`. Pin được cột đầu, cột cuối, hoặc cả hai.
`getCellLayout`, `getHeaderCellLayout`, `getRowHeaderLayout`, `getRowLayout` và các style helper cũ.
Layout trả về `region`, `top`/`left`, `zIndex`, `style`; offset tính theo visible view, column width và
row height hiện tại nên resize/reorder/ẩn cột được phản ánh. Helper chỉ tính position/metadata; ứng
dụng sở hữu scroll container, background, border, shadow và visual state. Prebuilt thêm marker
`data-frozen-column`, `data-frozen-row`, `data-frozen-region`, `data-frozen-gutter`.

## Bàn phím

| Phím                                       | Hành động                                    |
| ------------------------------------------ | -------------------------------------------- |
| Arrow keys                                 | Di chuyển active cell; clamp tại biên.       |
| `Tab` / `Shift+Tab`                        | Commit rồi sang phải/trái; clamp.            |
| `Enter` / `Shift+Enter`                    | Bắt đầu edit, hoặc commit rồi xuống/lên.     |
| `F2`                                       | Bắt đầu edit.                                |
| Ký tự printable                            | Bắt đầu edit với ký tự đó làm draft.         |
| `Escape`                                   | Cancel editing.                              |
| `Shift` + arrows                           | Mở rộng range.                               |
| `Home` / `End`                             | Cột đầu/cuối trong hàng.                     |
| `Ctrl/Cmd+Home` / `End`                    | Cell điều hướng đầu/cuối.                    |
| `PageUp` / `PageDown`                      | Di chuyển theo page size (mặc định 10 hàng). |
| `Shift+Home` / `End`                       | Mở rộng range tới biên hàng.                 |
| `Shift+PageUp` / `PageDown`                | Mở rộng range một page.                      |
| `Ctrl/Cmd+Shift+Home` / `End`              | Mở rộng range tới biên grid.                 |
| `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl+Y` | Undo/redo khi bật history.                   |
| `Shift+F10` / `ContextMenu`                | Mở context menu Prebuilt đã cấu hình.        |

Trên header đang focus: arrow di chuyển giữa header, `Enter`/`Space` chọn, `Shift+Arrow` resize. `Tab`
giữ trong grid theo thiết kế.

## Public types

Package export 46 runtime value và 190 type từ root. `dist/index.d.ts` là danh sách chuẩn. Các nhóm
chính:

| Khu vực            | Type tiêu biểu                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instance và option | `DataGridOptions`, `DataGrid`, `DataGridState`, `DataGridView`, `DataGridCapabilities`                                                                        |
| Cột và cell        | `DataGridColumn`, `DataGridCellAddress`, `DataGridCellState`, `DataGridCellProps`, `DataGridCellValue`                                                        |
| Editing            | `DataGridEditContext`, `DataGridEditChange`, `DataGridEditingSession`, `DataGridCommitResult`, `DataGridCancelResult`, `DataGridEditorProps`                  |
| Selection/range    | `DataGridSelectionState`, `DataGridRange`, `DataGridResolvedRange`, `DataGridRangeSelectionResult`                                                            |
| Clipboard/history  | `DataGridClipboardCodec`, `DataGridClipboardOperationResult`, `DataGridHistoryState`, `DataGridHistoryResult`                                                 |
| Sizing             | `DataGridSizingState`, `DataGridColumnSize`, `DataGridRowSize`, `DataGridResizeSession`                                                                       |
| Header/a11y        | `DataGridHeaderConfig`, `DataGridHeaderProps`, `DataGridRowProps`, `DataGridColumnHeaderProps`                                                                |
| Prebuilt           | `DataGridProps`, `DataGridExternalProps`, `DataGridColumns`, `DataGridFeatures`, `DataGridColumnType`, `DataGridEditingBehavior`, `DataGridContextMenuConfig` |
| Base Components    | `GridProps`, `GridCellProps`, `GridCellRenderState`, `GridEditorProps`                                                                                        |

`DataGrid` vừa là Prebuilt component value vừa là instance type của adapter.

## Tree shaking

Package dùng ESM, `sideEffects: false`, React và React DOM external, Core bundled. Import package không tạo grid
instance, global listener, timer hay DOM resource. Các lớp không dùng có thể bị loại bỏ trong bundler
production hỗ trợ; hãy kiểm tra với bundler và production build của bạn.

## Accessibility

- Focus là DOM focus thật với `tabIndex` roving; không dùng `aria-activedescendant`.
- Active cell là tab stop; cell khác là `tabIndex=-1`. Grid container là fallback và entry point ban đầu.
- Chỉ header đầu tiên trên mỗi trục là page tab stop; arrow di chuyển giữa header.
- Tab/Shift+Tab nằm trong grid như navigation key và clamp tại biên. Đây là tradeoff có chủ đích; cung
  cấp control thoát riêng nếu người dùng cần.
- Role, selection/readonly ARIA, index và resize ARIA do grid phát. Label, count, description và editor
  error text do ứng dụng sở hữu.
- Cell/grid read-only phát `aria-readonly`; không tự tạo disabled ARIA.
- `a11y.editorProps` và `a11y.errorProps` cung cấp invalid/busy/describedby.
- `useDataGridAnnouncements` đọc hoạt động của bảng cho screen reader qua live region dùng chung của cả trang
  (`@zealakit/ui-engine`). Bạn không cần render gì; hook trả về `announce` cho thông báo riêng của ứng dụng, label
  và message vẫn do ứng dụng sở hữu.

## Giới hạn

- Không có sorting, filtering, pagination, data fetching, aggregation hoặc formula engine tích hợp.
- Không có virtualizer tích hợp; ứng dụng quản lý virtual window và scroll container.
- Clipboard chỉ là text TSV; không hỗ trợ HTML/rich/Excel.
- Không có fill handle, multi-range selection, resize history, collaborative editing hoặc persistent
  history.
- Context-menu UI, announcement presentation, frozen-layout CSS và toolbar do ứng dụng sở hữu. Thư viện
  chỉ cung cấp state và primitive tương tác.
- External Prebuilt `DataGrid` render core column của instance với header humanize và editor của
  instance; custom external cell/header cần Base Components hoặc managed `DataGrid`.
- Chưa hoàn tất kiểm thử thủ công screen reader và hydration.
- Vue và Svelte adapter chưa được implement.
- Tree shaking được xác minh với Vite/Rolldown production consumer; bundler khác có thể khác.
