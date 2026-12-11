# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

Engine lõi Zealakit Data Grid (Zealagrid) không phụ thuộc framework và chạy hoàn toàn headless. Không có DOM, không có React, không có Vue hay Svelte ở đây — chỉ có state, command và subscription.

## Installation

```bash
pnpm add @zealakit/datagrid
```

Nếu bạn sử dụng framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, hoặc `@zealakit/datagrid-vanilla`), hãy cài đặt `@zealakit/datagrid` cùng với adapter tương ứng và `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` trả về một store cho mỗi instance. Adapter gọi các command và đọc snapshot; store thông báo cho các subscriber khi trạng thái tương tác thay đổi.

```ts
const store = createGridStore({
  rows,
  columns,
  getRowId,
  validateEdit,
  commitEdit,
  commitCellChanges,
});
store.selectCell({ rowId: 1, columnId: "name" });
store.getState(); // immutable snapshot
```

## Modules

Core được tổ chức theo từng thư mục domain; mỗi thư mục có một `index.ts` và được export qua subpath (`@zealakit/datagrid/<domain>`). `pnpm check:domains` kiểm soát hướng import giữa các domain.

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`, hàm so sánh bằng, listener guard, mã lỗi `GridError` / `GridRangeError` |
| `view` | Kiểu cột/vùng/capability, thứ tự điều hướng, mô hình ô, hình học vùng chọn và edge flags |
| `store` | Shared kernel: state, các lượt thông báo (notification passes), transaction commit-state |
| `headers` | Nhãn cột A/B/C, chuẩn hóa cấu hình header |
| `sizing` | Kích thước theo ID ổn định, phiên resize, ràng buộc min/max |
| `selection` | Ô active/selected, vùng chọn, chọn toàn bộ hàng/cột/tất cả |
| `editing` | Phiên chỉnh sửa, điều phối validate/commit, các kiểu batch change |
| `history` | Undo/redo theo operation |
| `clipboard` | Codec TSV có tag, lập kế hoạch copy/cut/paste/clear |
| `keyboard` | Chuẩn hóa `KeyboardInput` → `KeyboardResult`, key bindings, `getKeyboardIntent` (không DOM) |
| `modules` | Hợp đồng feature-module, kernel module giới hạn, pipeline view-stage của row-model |
| `row-model` | Các module sorting, filtering, search, grouping, aggregates, tree và pagination |
| `columns` | Ẩn/hiện cột, sắp xếp thứ tự, ghim cột, header nhiều cấp và flex widths |
| `rows` | Chọn hàng bằng checkbox, detail panels, pinned rows và các planner CRUD hàng |
| `fill` | Ghi theo nhóm (`transaction`, `fill`, `replace`), điền tiếp chuỗi (series continuation), lỗi theo từng ô |
| `data-source` | Cache block phía server, loại bỏ LRU, placeholder ID và lớp phủ ghi lạc quan (optimistic write overlays) |
| `serialization` | Export/import CSV chuẩn RFC 4180 và làm sạch layout-state không tin cậy |
| `grid` | Composition root (`createGridStore`), `updateView`, thay đổi capability ở runtime |

## Invariants

1. **Danh tính mang tính logic.** `{ rowId, columnId }` lấy từ `getRowId` và các ID cột của bạn. Các ID trùng lặp bị từ chối khi khởi tạo. Vị trí trong mảng không bao giờ là danh tính.
2. **Mỗi thứ một.** Tối đa một ô active, một ô selected, một vùng raw range, một phiên chỉnh sửa cho mỗi instance.
3. **Vùng chọn bị đóng băng khi đang chỉnh sửa.** Thay đổi vùng chọn hoặc range sẽ ném lỗi trong lúc đang chỉnh sửa.
4. **Bản nháp không bao giờ chạm vào `rows`.** Phiên chỉnh sửa giữ `initialValue` / `draftValue`; chỉ `commitEdit` (hoặc batch callback) mới có thể ghi dữ liệu ứng dụng.
5. **Validate trước, rồi mới commit.** Validation chạy trước commit callback tùy chọn; validation thất bại sẽ giữ nguyên phiên mở cùng bản nháp.
6. **Kết quả bất đồng bộ được bảo vệ.** Kết quả validation/commit đến muộn sẽ bị hủy nếu session id, draft revision hoặc instance đã thay đổi.
7. **No-op hoàn toàn im lặng.** Đặt cùng một giá trị sẽ không thông báo cho subscriber hay tăng `version` (ngoại trừ các batch clipboard thành công sẽ tăng `version`).
8. **Thông báo theo từng ô.** Subscriber của một ô chỉ chạy khi tư cách thành viên vùng chọn, trạng thái chỉnh sửa hoặc `dataVersion` của ô đó thay đổi.
9. **Core không có DOM.** Không sự kiện, không focus, không portal, không IME hay truy cập clipboard. Các adapter sẽ đảm nhận việc chuyển đổi.
10. **Một người ghi duy nhất.** `rows` chỉ thay đổi thông qua các callback của ứng dụng — bao gồm cả cut/paste/undo.
11. **Cập nhật view mang tính nguyên tử.** `updateView` kiểm tra toàn bộ mô hình hàng/cột trước khi thay đổi state; ID trùng lặp hoặc ràng buộc không hợp lệ sẽ giữ nguyên view trước đó.
12. **Các listener được cô lập.** Một listener ném lỗi không bao giờ chặn các listener khác, và các lệnh selection bị hoãn luôn được rút cạn trong cùng một lượt. Nếu không có `onListenerError`, lỗi đầu tiên (hoặc `AggregateError`) sẽ được ném lại sau lượt đó; nếu có, lỗi được báo cáo tại đó và không ném lại gì cả. Core không bao giờ tự log.
13. **Hai phiên bản.** `version` thay đổi trên bất kỳ thay đổi snapshot nào; `dataVersion` chỉ thay đổi khi dữ liệu hoặc view thay đổi, không bao giờ thay đổi khi chỉ đổi vùng chọn.
14. **Capabilities kiểm soát các thao tác ghi.** Mọi capability mặc định là bật. Chế độ chỉ đọc cấp grid và khả năng chỉnh sửa từng ô được store kiểm tra trước mọi đường dẫn đột biến (mutation path).

## Capabilities

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  capabilities: {
    editable: true, // default
    selectable: true, // default
    rangeSelectable: true, // default
    clipboard: { copy: true, cut: true, paste: true }, // defaults
  },
  isCellEditable: ({ row, rowId, columnId }) => row.locked !== true,
});
```

Các capability đã phân giải có thể lấy từ `getCapabilities()`; khả năng chỉnh sửa được truy vấn bằng `isCellEditable(cell)`. Thứ tự ưu tiên:

1. `editable: false` chặn việc chỉnh sửa bất kể `isCellEditable` trả về gì.
2. `isCellEditable` được đánh giá trên đối tượng hàng/cột hiện tại ở mỗi lần kiểm tra; nó không bao giờ được cache, và resolver ném lỗi được coi là không thể chỉnh sửa.
3. `selectable` kiểm soát các lệnh chọn; `rangeSelectable` kiểm soát thêm việc chọn vùng/header. Chọn đơn ô vẫn hoạt động khi chỉ `rangeSelectable` là `false`.
4. Các cờ clipboard độc lập với nhau. Copy không yêu cầu quyền chỉnh sửa; cut/paste/clear yêu cầu quyền chỉnh sửa cho mọi ô bị ảnh hưởng và áp dụng một cách nguyên tử.

Các thao tác bị chặn trả về kết quả tường minh (`not-editable` kèm danh sách các ô bị ảnh hưởng, `disabled`). Cut/paste/clear kiểm tra tất cả các ô đích trước khi gọi batch callback, do đó quyền hỗn hợp không bao giờ ghi nửa vời. Undo/redo bị chặn khi grid ở chế độ chỉ đọc hoặc một ô đích không thể chỉnh sửa; các stack lịch sử được giữ nguyên. Capabilities có thể thay đổi ở runtime mà không cần tạo lại instance:

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

Tắt `editable` sẽ hủy phiên chỉnh sửa đang hoạt động; tắt `rangeSelectable` sẽ thu gọn vùng chọn. Chỉ các ô đang được quan sát có quyền chỉnh sửa bị đảo ngược mới nhận thông báo, và state subscriber nhận một `version` mới. Cả hai hàm đều ném lỗi nếu gọi trong khi một lượt thông báo đang chạy. Quyền từng ô cũng đi theo `updateView`, và phiên chỉnh sửa sẽ bị hủy nếu ô của nó mất quyền chỉnh sửa.

## Cell range state

`getCellRangeInfo(cell)` trả về `{ inRange, isAnchor, edges }`; `edges` đánh dấu các cạnh của ô nằm trên chu vi vùng chọn (`null` nếu nằm ngoài vùng). Cell subscriber được thông báo khi bất kỳ thuộc tính nào trong membership, anchor hoặc edges thay đổi, nên việc mở rộng vùng chọn chỉ chạm vào các thành viên mới và chu vi cũ, không bao giờ chạm vào phần bên trong.

## Keyboard

Các tổ hợp phím mặc định (đã chuẩn hóa, không DOM): phím mũi tên, Shift+mũi tên (mở rộng), Ctrl/Cmd+mũi tên (nhảy tới mép grid; Shift mở rộng), Home/End và Ctrl/Cmd+Home/End (đầu/cuối hàng hoặc grid; Shift mở rộng), PageUp/PageDown (Shift mở rộng), Delete/Backspace (`clear-requested`; adapter chạy `clearSelectedCells`), Shift+Space (chọn hàng), Ctrl/Cmd+Space (chọn cột), Ctrl/Cmd+A (chọn tất cả). Phím Space đơn thuần vẫn bắt đầu chế độ gõ để sửa (type-to-edit). Tab, Enter, Escape, F2 và type-to-edit là cố định.

`KeyboardOptions.bindings` ghi đè tổ hợp phím cho từng intent (`DEFAULT_KEYBOARD_BINDINGS` liệt kê các tên). Một intent được liệt kê sẽ gắn chính xác với các tổ hợp phím đã cho; `null` để vô hiệu hóa nó. Tính năng "nhảy tới ô không rỗng tiếp theo" dựa trên dữ liệu chưa được triển khai; các thao tác di chuyển tới mép sẽ đi tới biên của grid.

## Feature modules

`GridOptions.modules` kết hợp các feature module khi khởi tạo. Một module nhận được một kernel giới hạn (đọc snapshot, `notifyCells`, `touchDataCells`, và `commitCellChanges` dưới write lock; không có raw mutable map) và trả về `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`. Tra cứu module bằng `store.getModule(name)`. Tên phải là duy nhất (`DG0010`).

Các giai đoạn row-model (`deriveView`) có một loại: `filter | sort | group | paginate`. Chúng chạy theo đúng thứ tự chuẩn đó bất kể thứ tự liệt kê (`store.deriveRowOrder(rowIds)`); hai giai đoạn cùng loại sẽ bị từ chối (`DG0011`). Thứ tự điều hướng tự động tuân theo view hiển thị đã dẫn xuất.

## Row model: sorting, filtering, search, tree, pagination

Các tính năng row-model là các module (`GridOptions.modules`). Pipeline sở hữu các hàng **nguồn** (source) và dẫn xuất ra các hàng **hiển thị** (displayed) qua các giai đoạn theo thứ tự cố định: filter → sort → group (tree) → paginate. Selection, range, clipboard, history và virtualization chỉ nhìn thấy các hàng hiển thị, nên không có mô hình selection thứ hai; thứ tự hiển thị được áp dụng thông qua cùng cơ chế cập nhật view như `updateView`, giúp kẹp (clamp) vùng chọn và thu gọn range không hợp lệ.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`): `SortingModel` đa cột, ổn định (stable), tính khóa một lần cho mỗi hàng mỗi lượt chạy, các hàm so sánh `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`, `compareBy`, và `autoCompare` cho kiểu hỗn hợp. Tùy chọn cột nằm trên `GridColumn.sort` (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` xoay vòng asc → desc → none. `manual: true` chỉ lưu trữ model.
- **Filtering** (`createFilteringModule`): kết hợp AND giữa các cột cộng thêm quick filter; các bộ lọc dựng sẵn gồm `includesText` (không phân biệt hoa thường/dấu), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`, `isNotEmpty`, `startsWith`, `regex` (giới hạn độ dài, pattern lỗi sẽ không khớp gì) và cây `FilterExpression` (`filter.fn: "expression"`). `getColumnFacets` trả về các giá trị kiểu Excel và số đếm trên các hàng vượt qua mọi bộ lọc khác. Tùy chọn cột: `GridColumn.filter`.
- **Search** (`createSearchModule`): tìm và làm nổi bật, không lọc bỏ. Kết quả khớp là các địa chỉ ô theo thứ tự điều hướng (giới hạn bởi `maxMatches`); `next`/`previous` di chuyển ô active.
- **Tree** (`createTreeModule({ getParentId })`): các hàng cây là các hàng dữ liệu thông thường. Các hàng cùng cấp giữ nguyên thứ tự sắp xếp; `filterMode` là `keep-ancestors` (mặc định) hoặc `leaf-only`. `flattenSubRows` chuyển dữ liệu lồng nhau thành danh sách phẳng. `getRowInfo(rowId)` trả về depth, `canExpand`, `expanded`, `setSize` và `posInSet` cho ARIA.
- **Pagination** (`createPaginationModule`): cắt lát thứ tự đã làm phẳng; `manual: true` + `rowCount` cho phân trang phía server. Một vùng chọn có điểm đầu/cuối rời khỏi trang sẽ thu gọn về ô active. Đi qua ranh giới trang bằng bàn phím sẽ bị kẹp lại (không tự chuyển trang).
- **Grouping** (`createGroupingModule`): gom nhóm theo một hoặc nhiều cột với các hàm tổng hợp (`GridColumn.aggregate`: `sum`, `avg`, `min`, `max`, `count`, `countDistinct` hoặc một hàm tùy chỉnh) và một footer tùy chọn. Tiêu đề nhóm và footer là **các hàng tổng hợp** (synthetic rows) với `GroupRowId` được intern (`{ kind, path }`, các đường dẫn bằng nhau trả về cùng một object). Core không bao giờ truyền chúng vào các callback của ứng dụng, chúng không bao giờ sửa được, paste và cut bỏ qua chúng (`not-editable`), và copy ghi ra văn bản hiển thị của chúng: khóa nhóm ở cột được gom nhóm, giá trị tổng hợp được tính lười và cache ở các cột khác. `getRowKind`, `getRowInfo` (độ sâu, bộ đếm ARIA), `getGroupChildren` và `getAggregate` mô tả chúng. Chỉnh sửa một ô dữ liệu chỉ làm mất hiệu lực các tổng hợp của các nhóm tổ tiên của nó và thông báo chính xác các ô đó; thay thế các hàng nguồn sẽ làm mới chúng sau khi view được áp dụng. Module bọc các cột mà Core nhìn thấy để các hàng tổng hợp có thể cung cấp giá trị (`store.getCellValue(cell)` đọc giá trị hiển thị). Không thể kết hợp nó với module tree (cả hai đều là giai đoạn `group`). Khi dùng grouping, `rowId` từ view có thể là `GroupRowId`.

Quy tắc: các lệnh sort/filter/expand không bao giờ ném lỗi khi đang chỉnh sửa; hàng đang sửa được **ghim tại chỗ** cho đến khi kết thúc chỉnh sửa (`rowModel.deferReorderWhileEditing`, mặc định `true`), sau đó mới di chuyển. `rowModel.selectionOnHide` là `"clamp"` (mặc định) hoặc `"clear"`. Thay đổi dữ liệu chỉ chạy lại các giai đoạn có đọc cột bị thay đổi (sửa một cột không được sắp xếp không bao giờ chạy lại sort). Các hàng bị ẩn bị loại khỏi copy/paste và không thể hoàn tác cho đến khi hiển thị lại. `getRowSourceIndex(rowId)` và `getSourceRowCount()` cung cấp vị trí nguồn. Chưa triển khai: `crossPageNavigation: "turn-page"`, sắp xếp nhóm theo giá trị tổng hợp, và footer được ghim (footer hiện là hàng cuối cùng của trang cuối cùng).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) sở hữu view cột `{ order, hidden, pinned: { left, right } }` và header `groups` tùy chọn. Nó là một giai đoạn cột trong pipeline: host giữ các cột nguồn và chỉ áp dụng các cột hiển thị cho Core (ghim trái, giữa, ghim phải), vì vậy điều hướng, clipboard và vùng chọn chỉ nhìn thấy một mô hình cột duy nhất. Các lệnh (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`, `pinColumn`) trả về trạng thái (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`, `last-visible`); thao tác di chuyển bị kẹp trong nhóm ghim của cột. Cột chấp nhận `hideable`, `reorderable` và `flex`; `setContainerWidth` phân bổ chiều rộng còn lại cho các cột `flex` cho đến khi chiều rộng do người dùng đặt cố định chúng. Thao tác di chuyển chỉ dẫn xuất lại view một lần (`subscribeView`) và không thông báo cho cell subscriber nào.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, được cài đặt dạng `rows()` trong React) bổ sung:

- **Chọn hàng** (các bản ghi được tích chọn, tách biệt với vùng ô): `{ mode: "include" | "exclude", ids }`. Chọn tất cả dùng chế độ exclude (O(1), "tất cả ngoại trừ"); `toggleRow`, `selectRows`, `selectRowRange` (theo thứ tự hiển thị), `selectAllRows({ scope })`, `getRowSelectionSummary`, và `subscribeRowChecked` theo từng hàng. `isRowSelectable` và `mode: "single"` được tôn trọng; xóa vùng chọn hàng không bao giờ chạm tới vùng chọn ô.
- **Hàng chi tiết (Detail rows)**: trạng thái mở rộng, `getDetailPanelId` (cho `aria-controls`) và `setRowDetailHeight`. Panel không phải là một hàng điều hướng.
- **Hàng ghim (Pinned rows)**: giai đoạn `pin` cuối cùng trong pipeline đặt các hàng đầu/cuối ở hai đầu của thứ tự điều hướng.
- **Thao tác hàng (Row operations)**: `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` là các planner gọi `commitRowChanges(ops)`; Core không bao giờ đột biến `rows`. Mỗi thao tác thành công là một mục trong stack undo có kiểm tra xung đột riêng của module (`undoRows`/`redoRows`; stack chỉ dịch chuyển sau khi thành công). Việc sắp xếp lại thứ tự bị chặn khi đang có sort (`reorder-blocked-by-sort`) trừ khi bật `allowReorderWhileSorted`.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **Ghi theo nhóm** (domain `fill`): transaction, fill và replace dùng chung một đường dẫn (write lock, validation giống paste, kiểm tra lại quyền chỉnh sửa, một `commitCellChanges`, một operation lịch sử, thông báo dữ liệu). `transaction(fn, { label })` xếp hàng `tx.set(cell, value)`; các loại operation lịch sử gồm `"transaction"`, `"fill"`, `"replace"` (với `label` tùy chọn). Thay đổi dữ liệu trong lúc validation sẽ làm lệnh ghi thất bại. Lỗi validation cuối cùng của một lần ghi thất bại được giữ lại cho từng ô (`getCellError`, được xóa ở lần ghi tiếp theo của ô đó).
- **Fill**: `planFill(source, target, { mode })` → `applyFill(plan)` (plan mang version/ID giống paste). Vùng đích là toàn bộ vùng kết quả và phải mở rộng vùng nguồn theo một trục về một phía. `"series"` tiếp tục các dãy số tuyến tính, ngày/tháng có bước nhảy đều và văn bản có số ở cuối, với `column.fillSeries` làm hook tùy chỉnh; nếu không thì sao chép. `fillSelection("down" | "right")` là Ctrl+D / Ctrl+R (`fill-down` / `fill-right` là các key binding tùy chọn bật).
- **Tiling paste**: `planPaste(data, undefined, { fill: "tile" })` lặp lại khối dữ liệu trên một vùng chọn có kích thước là bội số nguyên của khối đó.
- **Replace**: `search.replaceCurrent/replaceAll(text)` ghi qua một lần ghi theo nhóm; các ô khớp không thể chỉnh sửa được báo cáo trong `skipped`, các cột có kiểu dữ liệu chuyển đổi qua `clipboardCodec.parse`. Không có phím tắt mặc định.
- **Tiện ích chỉnh sửa**: `enterDirection` (`"down"`, `"right"`, `"none"`), và `commitEditToRange(sessionId)` (Ctrl/Cmd+Enter trong editor) ghi bản nháp vào vùng chọn mà phiên chỉnh sửa bắt đầu.
- **HTML clipboard**: `parseClipboardHtml` / `serializeClipboardHtml` đọc và ghi tập con `<table>` mà không cần DOM (tokenizer; chỉ lấy văn bản; bỏ qua script/style; span được mở rộng thành các ô trống; các gợi ý `x:num`/`x:bool` của Excel và `data-sheets-value` của Sheets trở thành giá trị có kiểu; cùng giới hạn kích thước như TSV).

## Dynamic data view

`updateView({ rows?, columns? })` thay thế mô hình hàng và/hoặc cột mà không cần tạo lại store. Các chiều bị bỏ qua được giữ nguyên.

- **Nguyên tử.** ID trùng lặp và ràng buộc kích thước không hợp lệ ném lỗi trước khi có bất kỳ thay đổi state nào.
- **Danh tính là trên hết.** Sắp xếp lại giữ nguyên `{ rowId, columnId }`; ID mới trở thành điều hướng được, ID bị xóa ngừng điều hướng được.
- **`unchanged`** có nghĩa là không có mảng chiều nào được truyền vào với tham chiếu khác. Một mảng mới với các phần tử giống hệt vẫn là một lần cập nhật, nhưng các ô chỉ được thông báo khi kết quả `getValue` thực tế của chúng thay đổi (`Object.is`).
- **Vùng chọn.** Ô active/selected hợp lệ được giữ lại. Ô bị xóa được kẹp vào hàng/cột còn sống gần nhất tại vị trí trước đó của nó; kết quả báo cáo `clamped`. Nếu không còn ô hợp lệ nào, vùng chọn được báo cáo là `cleared`. Vùng chọn range chỉ được giữ lại khi cả hai đầu mút đều tồn tại; nếu không nó bị thu gọn (raw range trở thành `null`) và các biên được tính lại theo thứ tự mới.
- **Chỉnh sửa.** Ô đang chỉnh sửa hợp lệ giữ nguyên phiên và bản nháp qua các lần thay thế và sắp xếp lại hàng/cột. Xóa ô đang chỉnh sửa sẽ hủy phiên. Nếu validation/commit bất đồng bộ đang chạy và đối tượng hàng hoặc cột của nó bị thay thế, phiên sẽ bị hủy để kết quả cũ không thể được áp dụng. Core không bao giờ tự động commit trong khi cập nhật view.
- **Lịch sử.** Lịch sử không bị viết lại hay loại bỏ. Các operation nhắm vào ô đã bị xóa trả về `invalid-cell`; đưa lại cùng ID đó vào làm operation đủ điều kiện trở lại, tùy thuộc vào kiểm tra xung đột giá trị hiện tại bình thường.
- **Kích thước.** Chiều rộng/chiều cao tường minh được giữ theo ID, kẹp theo ràng buộc mới và dọn dẹp cho các ID đã xóa. Các ID mới dùng mặc định đã cấu hình. Nhãn header và biên vùng chọn được tính lại theo thứ tự mới.
- **Thông báo.** Các ô thay đổi nhận một `dataVersion` mới; các ô không đổi không thông báo. Subscription của header chạy khi nhãn/chỉ mục thay đổi. Tư cách thành viên vùng chọn được tính lại qua việc sắp xếp lại, chèn và xóa.

Sorting, filtering và pagination vẫn do ứng dụng sở hữu: tính mảng hàng mong muốn và gọi `updateView`.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

Kết quả commit được phân biệt rõ: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. Không có event bus — kết quả thành công mang theo `EditChange`.

`Tab`/`Enter` được xử lý trong core: commit trước, chỉ điều hướng khi kết quả là `committed` hoặc `unchanged`. Điều hướng kẹp lại ở các mép. Phím ký tự in được khởi tạo bản nháp qua tùy chọn `beginEdit`, một lần.

Home/End di chuyển trong hàng hiện tại; Ctrl/Cmd+Home/End di chuyển tới biên grid; PageUp/PageDown di chuyển theo `pageRowCount` (mặc định 10) và kẹp lại. Các biến thể kèm Shift mở rộng vùng chọn. `Ctrl` và `Meta` tương đương nhau; các phím có modifier khác thuộc quyền trình duyệt. Kích thước trang được adapter cung cấp qua `handleKeyboardInput(store, input, { pageRowCount })`, nên Core không cần biết về viewport/DOM.

## Clipboard and history

- Dữ liệu clipboard là các ô `{ kind: "value" | "empty" }`; TSV là định dạng bên ngoài duy nhất.
- Một cột có thể cung cấp `clipboardCodec.serialize` / `clipboardCodec.parse`. Văn bản đã serialize được mang theo bên cạnh giá trị thô cho văn bản cut/copy; việc parse chạy trước validation/commit đối với văn bản bên ngoài. Các ô trống là thao tác xóa và không bao giờ bị parse. Ngoại lệ từ codec làm copy/cut/paste thất bại một cách tường minh; paste vẫn mang tính nguyên tử.
- Các kế hoạch copy/cut/paste mang theo một id + `dataVersion`, nên các plan bị cũ do thay đổi dữ liệu và các plan trùng lặp hoặc đang chạy bị từ chối thay vì áp dụng hai lần. Chỉ thay đổi vùng chọn không làm mất hiệu lực plan. Một plan chỉ được đánh dấu đã áp dụng sau khi commit thành công, nên batch thất bại có thể thử lại; điều này giả định `commitCellChanges` không ghi gì khi nó ném lỗi (ứng dụng sở hữu tính nguyên tử).
- `planPaste(data, target?, { overflow })` từ chối dữ liệu không vừa (`"reject"`, mặc định) hoặc dán phần vừa và báo cáo phần còn lại trong `plan.clipped` (`"clip"`). `parseClipboardText(text, { mode: "lenient" })` đọc văn bản bên ngoài như Excel/Sheets (dấu ngoặc kép lạc được coi là ký tự thường); chế độ `"strict"` mặc định round-trip với `serializeClipboardData`. Bộ nhớ đệm trùng lặp có giới hạn; các ID được giữ lại bao phủ vòng đời ứng dụng được hỗ trợ.
- Cut chụp payload trước, sau đó xóa nguồn bằng **một** batch `commitCellChanges`.
- `clearSelectedCells()` dùng chung write lock batch và kênh lịch sử như cut, không có payload clipboard hay validation. Nó ghi lại một operation `clear`.
- Lịch sử lưu trữ giá trị trước/mới của các ô bị ảnh hưởng (không bao giờ lưu snapshot toàn bộ grid). Một operation thành công = một mục; thất bại, no-op và hủy bỏ không được ghi lại. Undo/redo tái sử dụng `commitCellChanges`, chỉ dịch chuyển stack sau khi thành công, và từ chối ghi đè một giá trị đã thay đổi bên ngoài grid. Chúng không validate lại.
- `history.recordCommittedValues` ghi lại giá trị đích đã commit khi ứng dụng chưa phản ánh nó vào store (ví dụ, một lần cập nhật React state bất biến). Mặc định là `false`; Simple React API bật tùy chọn này.

## Security notes

- `formulaGuard` (mặc định `off`, `prefix-quote`, `strip`) viết lại **văn bản** được copy/cut bắt đầu bằng `=`, `+`, `-`, `@`, tab hoặc CR (chống tiêm công thức bảng tính). Số không bao giờ bị guard và giá trị có kiểu vẫn nằm trong payload, nên copy→paste nội bộ round-trip nguyên vẹn. Ghi đè theo từng cột: `clipboardCodec.formulaGuard`; theo từng lần gọi: `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` và `planPaste` đều từ chối nhiều hơn `maxCells` (mặc định 100 000) với `too-large` trước khi thực hiện công việc. Một lần copy/cut/paste 1M ô bị từ chối mất dưới 50 ms rất nhiều.
- Các validator và commit handler nhận đối số thứ hai `{ signal }` (edit validator nhận `context.signal`). Signal hủy (abort) khi dispose; edit signal cũng hủy khi bản nháp bị thay thế hoặc phiên kết thúc; paste validation cũng hủy khi dữ liệu thay đổi (lệnh paste sau đó trả về `stale`).
- Thông báo lỗi không bao giờ nhúng ID hàng/cột (xem bảng mã lỗi).

## Complexity notes

- Thay đổi vùng chọn chỉ thông báo cho các ô đang được quan sát có cờ thay đổi. Phép diff duyệt hiệu đối xứng của hình chữ nhật cũ và mới cộng với chu vi của chúng khi số đó nhỏ hơn số ô đang quan sát, ngược lại quét các ô đang quan sát với biên số nguyên: O(min(observed, changed region)).
- `updateView({ rows })` và `patchRows` đi theo đường dẫn O(replaced rows) khi độ dài, các ID và thứ tự không đổi (các hàng có cùng tham chiếu object không bị đọc lại qua `getRowId`). Mọi trường hợp khác sẽ dựng lại map. Do đó `getRowId` phải ổn định trên mỗi object hàng.
- `copySelection({ maxCells })` từ chối vùng chọn trên 100 000 ô theo mặc định (`too-large`).
- Paste validation chạy các validator từng ô qua một pool nhỏ (`pasteValidationConcurrency`, mặc định 16) hoặc một lần gọi batch `validateCellChanges`, và dừng với `stale` nếu dữ liệu thay đổi.
- Bộ phân tích TSV cắt lát (slice) các đoạn thông thường thay vì nối từng ký tự.

## Errors and result vocabulary

Vi phạm trạng thái/cách dùng ném `GridError` (hoặc `GridRangeError`, một `RangeError`, cho các số không hợp lệ) với `code` và `details` ổn định. Thông báo không bao giờ nhúng ID hàng/cột; các giá trị nằm trong `details`.

| Code | Meaning |
| --- | --- |
| `DG0001` | Trùng lặp row ID (`details.index`, `details.rowId`) |
| `DG0002` | Trùng lặp column ID |
| `DG0003` | Store đã bị dispose |
| `DG0004` | Lệnh được gọi trong khi lượt thông báo đang chạy |
| `DG0005` | Thay đổi vùng chọn khi phiên chỉnh sửa đang hoạt động |
| `DG0006` | Địa chỉ ô không tồn tại |
| `DG0007` | ID hàng/cột/header không xác định |
| `DG0008` | Kích thước hoặc ràng buộc kích thước không hợp lệ |
| `DG0009` | Cấu hình header không hợp lệ |
| `DG0010` | Trùng lặp tên module |
| `DG0011` | Hai giai đoạn view cùng loại |
| `DG0012` | Thứ tự patch hàng không hợp lệ |

Kết quả lệnh dùng chung một bộ từ vựng trạng thái: `disabled` (capability đang tắt), `not-configured` (thiếu handler), `invalid-*` (ID/session/plan không xác định), `in-progress` (đang giữ write lock), `stale` (dữ liệu đã thay đổi) và `unchanged` (no-op).

## What core does not do

DOM, focus, sự kiện bàn phím, IME, truy cập clipboard, rendering, virtualization/đo đạc, thuật toán sorting/filtering/pagination, lưu trữ dữ liệu bền vững. _Chính sách_ capability nằm ở ứng dụng; Core sở hữu việc _thực thi_ capability cho các thay đổi state. `updateView` chấp nhận view do ứng dụng tính toán nhưng không bao giờ tự tính toán view.

## Design decisions

Tóm tắt từ các ADR gốc; "open" nghĩa là quyết định chưa phải cuối cùng.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Danh tính ô ổn định `{ rowId, columnId }`, không bao giờ dùng index | Final |
| 0002 | Store giao dịch theo từng instance với snapshot bất biến | Final |
| 0003 | Phiên chỉnh sửa sở hữu trạng thái bản nháp; commit/cancel tường minh | Final |
| 0004 | Core sở hữu logic, adapter sở hữu DOM/focus/rendering | Final |
| 0005 | Core và DOM là các gói công khai; adapter khai báo chúng là peer dependency | Final |
| 0006 | Lớp editor: slot theo từng ô hiện tại, lớp nổi (floating layer) sau này | **Open** |
| 0007 | TanStack Table adapter | **Deferred** |
| 0008 | Chuẩn hóa đầu vào bàn phím và phân giải lệnh trong core | Final |
| 0009 | Ranh giới React adapter: một external store, không provider | Final |
| 0010 | Virtualization do ứng dụng sở hữu; adapter chỉ yêu cầu scroll + focus | Final |
| 0011 | Focus thật + roving tab index, không dùng `aria-activedescendant` | Final |
| 0012 | Vùng chọn sống trong selection snapshot dưới dạng `{ anchor, focus }` | Final |
| 0013 | Lập kế hoạch clipboard trong core, sự kiện trình duyệt ở adapter, ghi batch do ứng dụng thực hiện | Final |
| 0014 | Lịch sử dựa trên operation, kiểm tra xung đột, chỉ lưu trong bộ nhớ | Final |
| 0015 | dataVersion theo từng ô thay vì memoization hàng loạt | Final |
| 0016 | Dynamic data view nguyên tử; bảo toàn danh tính, sorting/filtering do adapter sở hữu | Final |
| 0017 | Đột biến có kiểm soát capability; quyền chỉnh sửa từng ô phân giải theo view hiện tại | Final |
| 0018 | Codec clipboard theo cột; TSV vẫn là định dạng bên ngoài duy nhất | Final |

Cũng đang mở: `Tab` vẫn là phím điều hướng grid (đánh đổi đã ghi nhận); các capability editability/read-only (`aria-readonly`) đã được triển khai, trong khi mô hình ARIA disabled-state riêng biệt được hoãn lại.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

Các thay đổi trên đường dẫn thông báo cần có benchmark trước/sau và một bài test chứng minh các ô không liên quan không bị rerender.
