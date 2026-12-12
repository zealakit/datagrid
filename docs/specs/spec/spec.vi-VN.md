# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid áp dụng luồng phụ thuộc một chiều nghiêm ngặt (`core → dom → adapters`):

```text
@zealakit/datagrid (private, DOM-free, framework-agnostic)
          │
          ▼
@zealakit/datagrid-dom (private, framework-free DOM runtime, focus, TanStack interop, conformance)
          │
          ├──▶ @zealakit/datagrid-react (public v1.0.0-beta.1; peer: react, react-dom, @zealakit/ui-engine)
          ├──▶ @zealakit/datagrid-vue (Vue 3 adapter; conformance-tested)
          ├──▶ @zealakit/datagrid-svelte (Svelte 5 adapter; conformance-tested)
          └──▶ @zealakit/datagrid-vanilla (Vanilla DOM adapter; conformance-tested)
```

| Gói | Đường dẫn | Mức hiển thị | Vai trò & Bản dựng |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | Engine TypeScript thuần túy gồm 18 thư mục domain được xuất qua subpath (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | Runtime DOM không phụ thuộc framework (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + bộ kiểm thử tuân thủ dùng chung cho adapter (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | Công khai (`1.0.0-beta.1`) | Adapter React chính. `core` và `dom` là `devDependencies` được vendor vào `dist/vendor/{core,dom}` khi đóng gói. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | Xem Mục 6 | Các adapter anh em dùng chung `dom` và vượt qua `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` phân tích các cạnh `import`/`export` tĩnh và động trong `packages/core/src` và `packages/react/src`, thoát với mã khác 0 nếu phát hiện bất kỳ phụ thuộc chéo thư mục nào không được phép:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (lưu ý: `modules` bỏ qua `selection`, sử dụng `["foundation", "view", "store", "editing"]`)
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`, `columns`, `rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**:
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - Các thư mục domain (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - Các thư mục tổng hợp (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` cho phép thêm `"clipboard"`, `"history"`.
  - `grid` → tất cả các thư mục trên; `components/base` → tất cả các thư mục trên + `"grid"`; `components/prebuilt` → tất cả các thư mục trên + `"grid"` + `"components/base"`.
  - Các module triển khai phải import trực tiếp module đích, **không bao giờ** import root barrel (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

Thực thi **Quy tắc X36**: quét toàn bộ tệp trong kho lưu trữ (loại trừ `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, tệp khóa và markdown trong `plans/docs/_plans`) đồng thời đi theo symlink. Thất bại nếu xuất hiện bất kỳ `@zealakit/<other-component>` hoặc đường dẫn anh em tương đối (`../<other-component>`) nào cho `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview` hoặc `quill`. Chỉ `@zealakit/ui-engine` được dùng chung.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) chỉ được dùng cho điều phối cấp trang, không bao giờ dùng cho tạo kiểu trực quan:

| Thành phần gốc | Điểm gọi React | Điểm gọi Adapter anh em | Hành vi & Hợp đồng |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | Đẩy các thông báo lưới/phân trang đã định dạng (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) tới live region toàn trang của engine. `useDataGridAnnouncements` chỉ trả về `{ announce }` (không render phần tử region). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | Đăng ký `DataGridEditor` và `PrebuiltContextMenu` đang hoạt động vào ngăn xếp lớp của engine để phím `Escape` đóng các lớp phủ trên cùng (ví dụ: dropdown) trước khi hủy chỉnh sửa hoặc đóng hộp thoại bao ngoài. Trình chỉnh sửa tùy chỉnh gọi `preventDefault()` để giữ lại `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **Điểm vào duy nhất**: `package.json` định nghĩa `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` từ chối mọi subpath export hoặc wildcard `export * from`).
- **Ba lớp lũy tiến**:
  1. **Hooks & Hàm**: `createDataGrid`, các hook trạng thái/đăng ký (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), các hook tương tác (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), định cỡ/bố cục/ảo hóa (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), các module hàng/cột (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, cùng với hook, hàm trợ giúp prop, vị từ, `flattenSubRows`), tô dữ liệu (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), máy chủ (`useDataGridLoading`, `useDataGridPendingWrites`), lưu trữ/xuất (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, các bộ kiểm tra kết quả (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`) và các gói thông báo Prebuilt (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **Thành phần cơ sở**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **Thành phần dựng sẵn (Prebuilt)**: `DataGrid` (xuất cả giá trị component lẫn kiểu thực thể `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) chấp nhận hai dạng prop loại trừ lẫn nhau:
- **Chế độ được quản lý (`DataGridProps`)**: Yêu cầu `rows`, `columns`, `getRowId`. Chấp nhận `features`, các bí danh tiện lợi cấp cao nhất (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **Chế độ thực thể ngoài (`DataGridExternalProps`)**: Chấp nhận `instance` (`DataGrid<TRow, TRowId, string>`) và `DataGridExternalFeatures` chỉ dành cho trình bày (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). Trộn `instance` với bất kỳ prop được quản lý nào (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) sẽ ném lỗi đồng bộ khi render.

**Bề mặt tùy chỉnh**:
- **Cột (`DataGridColumnDef` trong [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` hoặc `getValue`, `formatValue`, trình kết xuất ô tùy chỉnh, `editable` (boolean hoặc vị từ), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **Trình chỉnh sửa**: `column.component` nhận `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **Khung viền & Menu**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **Modules**: Khai báo qua `features` trong Prebuilt hoặc theo lệnh qua `createDataGrid({ modules: [...] })` / `useDataGridModule` trong chế độ Hooks/Base (`GridModule` nhận `ModuleKernel` bị giới hạn).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core ném `GridError` (hoặc `GridRangeError` cho vi phạm số học/ràng buộc) với mã ổn định; ID hàng/cột nằm trong `error.details`, không bao giờ nằm trong `error.message`:

| Mã | Ý nghĩa | Điểm ném lỗi chính |
| --- | --- | --- |
| `DG0001` | Trùng ID hàng | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | Trùng ID cột | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store đã bị hủy | `store/kernel.ts` |
| `DG0004` | Lệnh được gọi trong lúc đang thông báo | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | Thay đổi vùng chọn khi phiên chỉnh sửa đang mở | `selection/create-selection.ts` |
| `DG0006` | Địa chỉ ô không tồn tại | `view/cell-model.ts` |
| `DG0007` | Không rõ ID hàng/cột/tiêu đề | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | Kích thước hoặc ràng buộc kích thước không hợp lệ | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | Cấu hình tiêu đề không hợp lệ | `headers/header-config.ts` |
| `DG0010` | Trùng tên module | `modules/create-modules.ts` |
| `DG0011` | Hai giai đoạn view cùng loại (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | Thứ tự vá hàng không hợp lệ | `view/row-patch.ts` |

Kết quả lệnh trả về đối tượng trạng thái phân biệt thay vì ném lỗi cho các từ chối dự kiến: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **Định danh logic**: Các ô được định khóa bởi `{ rowId, columnId }`. `getRowId` phải có tính tất định trên mỗi đối tượng hàng để `updateView({ rows })` và `patchRows` có thể đi theo nhánh nhanh `O(replaced rows)` khi độ dài, ID và thứ tự khớp nhau.
- **Hai bộ đếm phiên bản**: `GridState.version` tăng lên ở mọi thay đổi ảnh chụp trạng thái; `GridState.dataVersion` chỉ tăng khi biến đổi view/dữ liệu (không bao giờ tăng khi chỉ thay đổi vùng chọn), ngăn việc thay đổi vùng chọn làm mất hiệu lực kế hoạch clipboard/fill.
- **Đăng ký từng ô & So sánh vùng**: `useDataGridCell` đăng ký qua `subscribeCell`; cập nhật vùng tính toán diff cờ bit (`inRange`, `isAnchor`, `edges`) trong `O(min(observed, changed region))` bằng phương pháp khử trùng lặp tuyến tính bảo toàn thứ tự.
- **Cô lập listener & Tái nhập**: Các listener chạy cô lập (`onListenerError`, hoặc `AggregateError` nếu nhiều listener ném lỗi). Các lệnh chọn tái nhập được xả trong cùng lượt thông báo; các lệnh vùng, chỉnh sửa, view và năng lực sẽ ném `DG0004` nếu được gọi giữa lượt thông báo.

### 3.2 Editing Lifecycle & Focus Restoration

- **Máy trạng thái**: `editing → validating → committing → closed` (`commit-failed` giữ phiên và bản nháp mở). Bản nháp dùng phép so sánh `Object.is` và không bao giờ biến đổi hàng nguồn.
- **An toàn bất đồng bộ**: Trình xác thực và trình xử lý commit nhận `{ signal: AbortSignal }`, bị hủy khi dispose, bản nháp bị thay thế, kết thúc phiên hoặc dữ liệu thay đổi trong lúc dán. Kết quả bất đồng bộ cũ bị loại bỏ bằng cách kiểm tra ID phiên và phiên bản bản nháp.
- **Quản lý tiêu điểm**: `DataGridEditor` chỉ mount cho ô đang chỉnh sửa. Trình chỉnh sửa đăng ký input qua `registerFocusTarget`; việc unmount/remount do ảo hóa bảo toàn phiên Core và lấy lại tiêu điểm đồng bộ khi remount, trong khi unmount thực sự rơi về container của lưới qua microtask chỉ khi tiêu điểm rơi vào `document.body`. Không tồn tại cơ chế commit-on-blur hoặc commit-on-unmount.

### 3.3 Row-Model, Column & Row Pipelines

- **Thứ tự giai đoạn**: Các module đăng ký hook `ViewStage` được thực thi theo thứ tự chuẩn: `filter → sort → group → paginate`, theo sau là giai đoạn `pin` của module `rows`. Ghi nhớ giai đoạn theo dõi định danh đầu vào, phiên bản mô hình và các cột đã đọc (chỉnh sửa cột chưa sắp xếp không gây sắp xếp lại).
- **Ghim khi chỉnh sửa**: Với `rowModel.deferReorderWhileEditing` (mặc định `true`), hàng đang chỉnh sửa được giữ cố định ở vị trí hiển thị cho đến khi đóng chỉnh sửa. `rowModel.selectionOnHide` mặc định là `"clamp"` (hoặc `"clear"`).
- **Loại trừ lẫn nhau giữa Grouping và Tree**: Cả `grouping` và `tree` đều đăng ký giai đoạn `group`; cài đặt cả hai sẽ ném `DG0011`. `grouping` tạo các `GroupRowId` nội hóa (`{ kind, path }`) không bao giờ chỉnh sửa được, bị bỏ qua khi cắt/dán và không bao giờ truyền vào callback hàng của ứng dụng.
- **Bố cục cột (module `columns`)**: Sở hữu `{ order, hidden, pinned: { left, right } }`, tiêu đề `groups` và phân bổ độ rộng `flex` qua `setContainerWidth`. Sắp xếp lại cột chỉ suy diễn lại view một lần (`subscribeView`) mà không kích hoạt subscriber của ô.
- **Tính năng hàng (module `rows`)**: Chọn hàng bằng hộp kiểm dùng `{ mode: "include" | "exclude", ids }` (chọn tất cả O(1)), tách biệt khỏi vùng ô; bảng `detail` bị loại khỏi thứ tự điều hướng; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` lập kế hoạch thao tác cho `commitRowChanges` và duy trì ngăn xếp `undoRows`/`redoRows` kiểm tra xung đột riêng biệt (sắp xếp lại bị chặn khi đang sắp xếp trừ khi bật `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Clipboard**: Payload nội bộ gắn thẻ ô `{ kind: "value" | "empty" }`; hỗ trợ TSV (`strict` / `lenient`) và HTML `<table>` không phụ thuộc DOM (`parseClipboardHtml` / `serializeClipboardHtml` với `x:num`/`x:bool` của Excel và `data-sheets-value` của Sheets). `formulaGuard` (`"off" | "prefix-quote" | "strip"`, mặc định Prebuilt `"prefix-quote"`) bảo vệ văn bản chuỗi được sao chép. Thao tác vượt quá `maxCells` (mặc định `100,000`) thất bại ngay từ đầu với `too-large`; xác thực từng ô khi dán mặc định `pasteValidationConcurrency = 16`.
- **Ghi theo nhóm (domain `fill`)**: `transaction`, `fill` và `replace` dùng chung một khóa ghi, một đường ống xác thực và một thao tác lịch sử duy nhất. Ghi thất bại lưu lỗi từng ô có thể đọc qua `getCellError` / `useDataGridCellError`.
- **History**: Lưu chênh lệch giá trị cũ/mới của các ô bị ảnh hưởng (giới hạn mặc định `100`), kiểm tra xung đột giá trị hiện tại trước khi áp dụng lô `commitCellChanges` nghịch đảo, không xác thực lại khi hoàn tác/làm lại và chỉ di chuyển ngăn xếp sau khi commit được giải quyết. Prebuilt bật `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **Cập nhật được tại runtime (Không tạo lại)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` cập nhật qua `grid.setCapabilities(...)`; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` chỉ phục vụ trình bày.
- **Tác nhân tạo lại (`resolvedFeatures.signature`)**: Thay đổi `history` (bật/giới hạn), sự hiện diện của `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree` hoặc `pagination` sẽ kích hoạt tạo lại thực thể.
- **Hoãn cập nhật/tạo lại khi đang chỉnh sửa**: Nếu `grid.getState().editing !== null`, các cập nhật view (`pendingViewRef`) và tạo lại (`pendingRecreateRef`) được hoãn lại và xả qua `queueMicrotask` ngay khi chỉnh sửa đóng. Quá trình tạo lại giữ nguyên `activeCell` và `range` nếu vẫn hợp lệ.
- **Chẩn đoán**: Thay đổi tham chiếu mảng `columns` qua ≥3 lần render liên tiếp với các định nghĩa giống nhau nông sẽ phát cảnh báo `columns-identity-churn` qua `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` duy trì cây Fenwick trên kích thước hàng/cột của Core, đăng ký `scrollToCell` với trình quản lý tiêu điểm để khôi phục tiêu điểm ngoài màn hình và giới hạn chiều cao cuộn qua `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) tự động bật ảo hóa hàng khi `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, chiều cao khung nhìn `height = 480`), trừ khi bị ghi đè tường minh bằng `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **Bộ đệm khối & Đồng thời**: Tải các dải hàng theo khối với cơ chế loại bỏ LRU (ghim khối của hàng đang hoạt động/chỉnh sửa để không bị loại bỏ). Thay đổi mô hình sắp xếp/lọc sẽ hủy các yêu cầu đang chạy (`AbortSignal`), xóa bộ đệm và loại bỏ phản hồi cũ.
- **Hàng giữ chỗ (Placeholder)**: Các chỉ số chưa tải phân giải thành ID nội hóa `{ kind: "placeholder", index }` (`grid.server.isPlaceholder(id)`). Hàng giữ chỗ có thể điều hướng, không bao giờ chỉnh sửa được, sao chép thành rỗng, hiển thị `loading`/`data-loading` và chuyển vùng chọn ô hoạt động sang hàng đã tải tại chỉ số đó sau khi phân giải.
- **Ghi & Ràng buộc cứng**: Hỗ trợ lớp phủ từng ô `"optimistic"` (lịch sử chỉ ghi lại sau khi promise máy chủ hoàn tất). **Ràng buộc**: `search` chỉ truy vấn các hàng đã tải; sao chép vùng chưa tải cho ra ô rỗng; dán vào hàng giữ chỗ thất bại; `selectAll` dùng chế độ exclude; **cấm gọi `updateView({ columns })` trong chế độ server** vì sẽ ghi đè các accessor máy chủ đã bọc.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **Bản dựng TypeScript không gộp (Unbundled)**: Mỗi gói được dựng bằng `tsc -p tsconfig.build.json` (thay thế Rslib theo [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), xuất ra ESM `.js` và `.d.ts` vào `dist/`.
2. **Vendor khi đóng gói ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - Giải nén tarball `pnpm pack` của adapter vào thư mục tạm.
   - Sao chép `packages/core/dist` → `package/dist/vendor/core` và `packages/dom/dist` → `package/dist/vendor/dom`.
   - Viết lại toàn bộ specifier được trích dẫn `@zealakit/datagrid` và `@zealakit/datagrid-dom` trong `.js`, `.d.ts` và `.svelte` thành đường dẫn tương đối vào `dist/vendor/{core,dom}` (ném lỗi nếu có 0 specifier được viết lại hoặc còn specifier mẫu không phải chuỗi hằng).
   - Loại bỏ `@zealakit/datagrid`, `@zealakit/datagrid-dom` và mọi `devDependencies` khỏi `package.json` đã đóng gói, gộp mọi `dependencies` runtime từ `core`/`dom` và đóng gói lại qua `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Script | Nguồn | Quy tắc / Ngưỡng áp dụng |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | Chạy `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) và yêu cầu khớp từng byte với [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) đã commit. |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | JS nén gzip trên `packages/{core,dom,react}/dist`: mức cơ sở **`170,890` bytes gzip**, **dung sai `0.02` (2%)**, tối đa **`174,307` bytes**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | Đóng gói tarball đã vendor; xác minh `dist/vendor/{core,dom}`, không còn specifier riêng tư trong `.d.ts`/`.js`, giữ external cho `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`, chỉ có `exports["."]`, `sideEffects: false`, khớp thẻ prerelease và chạy sạch phía người dùng. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | Chạy bản dựng production Vite cho các kịch bản `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid` và `D-mixed-api`; khẳng định các lớp/điểm đánh dấu không dùng (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting`, v.v.) bị loại bỏ mã chết. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | Chặn mọi import chéo thư mục bất hợp pháp trong `packages/core/src` hoặc `packages/react/src` (Mục 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | Quét cô lập liên thành phần theo Quy tắc X36 (Mục 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | Chặn `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` trên `packages/` và `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | Từ chối `/Users/`, `_plans-finish` và `_plans-init-monitor` trong `src/` và `README.md` của adapter công khai. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | Bắt buộc tên tệp kebab-case `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (và `PascalCase.svelte` cho Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | Xác minh `README.md` (>50 ký tự, không có `TODO`, có nhắc tên gói) và `LICENSE` trên các adapter công khai. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | Kiểm tra vị trí `@zealakit/ui-engine` và cấm specifier `link:`/`file:` (xem Mục 6 về xung đột). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | Kiểm tra import `@zealakit/ui-engine` trong các cây `src/` bắt buộc (xem Mục 6 về xung đột `dom`). |
| `pnpm test` / `test:browser` / `test:scripts` | [`package.json`](../../../package.json) gốc | Bộ kiểm thử đơn vị/jsdom Vitest, bộ trình duyệt Playwright Vitest, trình chạy kiểm thử Node cho `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | Ma trận tương thích React/TypeScript + benchmark Core/React. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` đang ở `"mode": "pre"` với `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (chạy thử `scripts/publish.ts`) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` xác minh các phiên bản prerelease `-beta.N` khớp với `.changeset/pre.json`, dựng tất cả các gói, đóng gói tarball đã vendor vào `artifacts/`, kiểm tra từng tarball để đảm bảo có đủ tệp `dist/vendor/{core,dom}`, cấm `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:` và các chuỗi `@zealakit/datagrid-{core,dom}` chưa viết lại trước khi xuất bản.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **Quyết định thiết kế đang mở (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (Mở)**: Vị trí lớp trình chỉnh sửa nổi (`DataGridEditor` hiện render như một khe từng ô trung tính về lớp, tích hợp với `createLayer`).
  - **ADR 0007 (Hoãn)**: Adapter TanStack Table chuyên biệt (chỉ hỗ trợ tương tác qua `fromTanStackTable(table).sync()`).
  - **Đánh đổi Bàn phím & ARIA**: `Tab`/`Shift+Tab` mặc định kẹp bên trong lưới (`keyboard.tabBehavior: "exit"` là tùy chọn bật thêm); chưa có mô hình năng lực ARIA cho trạng thái vô hiệu hóa.
- **Phạm vi kiểm thử chưa xác minh / bị giới hạn**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.vi-VN.md): Ma trận trình đọc màn hình thủ công (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) và ma trận IME (Safari/Firefox cho tiếng Nhật, tiếng Trung giản thể, tiếng Hàn, tiếng Việt Telex) đang ở trạng thái `not run`.
  - [`README.md`](../../../README.md) gốc: Ma trận trình đọc màn hình thủ công và hydration chưa hoàn thiện cho `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): Kiểm thử trình duyệt bị bỏ qua trên user agent không phải Chrome (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **Nút thắt kiến trúc & Trường hợp biên**:
  - **Dựng lại View**: Thêm/xóa/sắp xếp lại hàng trong `updateView({ rows })` sẽ dựng lại các map nội bộ (nhánh nhanh `O(replaced rows)` chỉ áp dụng khi độ dài hàng, ID và thứ tự không đổi).
  - **Tạo lại thực thể được quản lý**: Bật/tắt `features` gắn với module hoặc thay đổi danh tính `onCellsChange` trên `<DataGrid>` sẽ hủy và tạo lại store (được hoãn khi đang chỉnh sửa).
  - **Bộ đệm một phần ở chế độ Server**: Tìm kiếm chỉ quét các hàng đã tải; sao chép phần chưa tải cho ra ô rỗng; dán vào ô giữ chỗ bị chặn; `updateView({ columns })` làm hỏng accessor máy chủ.
  - **Thông báo bố cục đồng bộ**: Core phát thông báo bố cục/kích thước đồng bộ, nên các hook lưu trữ như `useDataGridLayoutState` cần dùng `debounceMs`.

---

## 6. Discrepancies & Follow-ups

Các sai lệch sau đây đã được ghi nhận trong đợt kiểm toán ban đầu và **đã được khắc phục** (chính sách đa adapter `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` so với `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` báo lỗi nếu bất kỳ gói nào đặt `@zealakit/ui-engine` vào `peerDependencies`, mâu thuẫn trực tiếp với `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` và `scripts/validate-package.ts:206-210`, vốn yêu cầu `"@zealakit/ui-engine": "^1.0.0-beta.1"` trong `peerDependencies`. Ngoài ra, `packages/vue`, `packages/svelte` và `packages/vanilla` import `@zealakit/ui-engine` trong `src/` nhưng chỉ liệt kê ở `devDependencies`.
2. **`scripts/check-engine-usage.ts` so với `packages/dom/src`**: `scripts/check-engine-usage.ts:5` yêu cầu `"dom"` phải import `@zealakit/ui-engine`, nhưng `packages/dom/src` không chứa import `@zealakit/ui-engine` nào.
3. **Khả năng xuất bản của Vue / Svelte / Vanilla**: `AGENTS.md` (dòng 24, 31, 61) và `.changeset/README.md` mô tả Vue/Svelte là riêng tư/chưa xuất bản và nêu chỉ React có thể xuất bản, trong khi `packages/{vue,svelte,vanilla}/package.json` khai báo `"private": false`, `"version": "1.0.0-beta.1"` và `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` khẳng định Vue và Svelte có thể xuất bản; `scripts/publish.ts:8-13` xuất bản cả bốn adapter; và `artifacts/` chứa các tarball `1.0.0-beta.1.tgz` cho cả bốn gói.
4. **Hạn chế lỗi thời trong `README.md` gốc**: `README.md:115-118` tuyên bố không có sẵn sắp xếp, lọc, phân trang, virtualizer, HTML clipboard hoặc fill handle, trái ngược với các module đã triển khai và xuất trong `packages/react/src/index.ts`.
5. **`DG0012` chưa được tài liệu hóa trong `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` định nghĩa `DG0012` (được ném trong `packages/core/src/view/row-patch.ts:56,63`), bị bỏ sót trong `packages/core/README.md:375-387`.
6. **Bảng module chưa đầy đủ trong `packages/core/README.md`**: `packages/core/README.md:32-45` liệt kê 12 thư mục domain và bỏ sót 6 thư mục đang hoạt động (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) có mặt trong `packages/core/src/`, `packages/core/package.json` và `scripts/check-domains.ts`.
7. **Phát biểu về mô hình năng lực trong `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` và `packages/core/README.md:425-426` nêu không tồn tại mô hình năng lực disabled/read-only, trong khi `capabilities`, `isCellEditable`, `setCapabilities` và `aria-readonly` đã được triển khai và ghi tài liệu trong `packages/core/README.md:77-119` và `packages/react/CHANGELOG.md:38-45` (chỉ thiếu một mô hình trạng thái/ARIA `disabled` tách biệt).
8. **Bí danh `grid` đã lỗi thời trong `AGENTS.md`**: `AGENTS.md:161-163` đề cập đến bí danh `grid` đã lỗi thời trên Prebuilt `DataGrid`, trong khi `packages/react/src/components/prebuilt/data-grid.tsx` và `props-types.ts` chỉ chấp nhận `instance`.
