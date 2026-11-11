# Zealakit Data Grid — Kiến trúc Core (`packages/core`)

> Tài liệu này mô tả engine **private, framework-agnostic, DOM-free** nằm trong
> `packages/core`. Đây là nguồn sự thật cho hành vi của mọi adapter.
>
> Đọc kèm: `packages/core/README.md`, `packages/core/src/types.ts`,
> `packages/core/src/store.ts`.

---

## 1. Vai trò và ràng buộc

`packages/core` cung cấp:

- Store per-instance (`createGridStore`) với snapshot bất biến.
- Selection một ô + range; editing session; keyboard command resolution.
- Clipboard planning/serialization; lịch sử undo/redo; sizing; header config.
- Capability enforcement cho mọi mutation path.
- Notification theo ô và theo vùng.

**Tuyệt đối không có trong Core:**

- React/Vue/Svelte, hook, component.
- `document`, `window`, `HTMLElement`, `KeyboardEvent`, `FocusEvent`, `CompositionEvent`.
- Focus, portal, IME listener, system clipboard, virtualization/measurement.
- Ghi dữ liệu ứng dụng (rows) — chỉ đọc qua `column.getValue`.
- Event bus, plugin system, global singleton.

Core là **source-only**, `private: true`, được bundle vào adapter. `packages/core/package.json`
trỏ `main`/`types` về `src/index.ts`; script `build` chỉ là `tsc --noEmit`.

---

## 2. Module map

| File           | Trách nhiệm                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `identity.ts`  | `CellAddress`, `createCellAddress`, `cellAddressesEqual`                                                                       |
| `types.ts`     | Toàn bộ contract: options/state/store, editing, clipboard, history, capabilities, view, sizing                                 |
| `editing.ts`   | Session bất biến, `Object.is`, `EditChange`, session id                                                                        |
| `keyboard.ts`  | `KeyboardInput`, `KeyboardIntent`, `KeyboardResult`, `handleKeyboardInput`                                                     |
| `clipboard.ts` | `ClipboardCell`/`ClipboardData`, TSV serialize/parse, giới hạn                                                                 |
| `headers.ts`   | `A/B/C…` label, chuẩn hoá header config                                                                                        |
| `sizing.ts`    | Defaults, constraints, resize session types, clamp/validate số                                                                 |
| `store.ts`     | `createGridStore`: selection, editing orchestration, range, clipboard, history, sizing, subscriptions, `updateView`, `dispose` |

Test đi kèm (17 file Core): `identity`, `store`, `editing`, `keyboard`, `keyboard-intent`,
`keyboard-navigation`, `range`, `clipboard`, `clipboard-codec`, `history`, `capabilities`,
`sizing`, `headers`, `view`, `navigation`, `stress`, `index`.

---

## 3. `GridOptions` — đầu vào của store

```ts
type GridOptions<TRow, TRowId, TColumnId> = {
  rows: readonly TRow[];
  columns: readonly GridColumn<TRow, TColumnId>[];
  getRowId: (row: TRow, index: number) => TRowId;

  validateEdit?: (context: EditContext) => EditValidationResult | Promise<...>;
  commitEdit?: (context: EditContext) => void | Promise<void>;

  validateCellChange?: (change: CellChange) => CellChangeValidationResult | Promise<...>;
  commitCellChanges?: (changes: readonly CellChange[]) => void | Promise<void>;

  history?: { enabled?: boolean; limit?: number; recordCommittedValues?: boolean };
  sizing?: GridSizingOptions;
  headers?: GridHeaderOptions;
  capabilities?: GridCapabilities;
  isCellEditable?: (context: { row; rowId; columnId }) => boolean;
};
```

### Điểm cần nhớ

- `rows`/`columns` được copy và freeze khi tạo store.
- `getRowId` được gọi với `(row, index)`; index chỉ dùng khi khởi tạo/`updateView`, không phải
  identity.
- `history` mặc định **enabled** với limit 100 nếu không truyền `enabled:false`; nhưng muốn ghi
  history thực tế phải có `commitCellChanges`. `undo()` không có callback → `not-configured`.
- `capabilities` immutability: resolve một lần khi tạo; không đổi được sau đó.
- `isCellEditable` được gọi **mỗi lần kiểm tra**, không cache; throw → coi như không editable.
- `sizing.rowSizing(row)` trả constraints theo hàng; constraints theo cột lấy từ
  `column.minWidth/maxWidth`.

---

## 4. State và identity

### 4.1 `GridState`

```ts
type GridState<TRow, TRowId, TColumnId> = {
  readonly rows: readonly TRow[];
  readonly columns: readonly GridColumn<TRow, TColumnId>[];
  readonly activeCell: CellAddress | null;
  readonly selectedCell: CellAddress | null;
  readonly range: CellRange | null; // { anchor, focus } thô
  readonly editing: EditingSession | null;
  readonly version: number;
};
```

- `getState()` trả về **cùng một reference** cho đến khi state đổi; adapter dùng làm snapshot
  cho `useSyncExternalStore`.
- `getSelectionState()` trả về `{ activeCell, selectedCell, range }` cached riêng, không chứa
  rows/columns/editing/version.

### 4.2 Navigation order

```ts
type GridNavigationOrder<TRowId, TColumnId> = {
  readonly rowIds: readonly TRowId[];
  readonly columnIds: readonly TColumnId[];
  readonly getRowIndex: (rowId) => number; // -1 nếu không tồn tại
  readonly getColumnIndex: (columnId) => number;
};
```

- Được tạo lại khi view đổi; array frozen.
- Là nguồn duy nhất cho “ô tiếp theo/trước”, Home/End, PageUp/Down, resolve range bounds.
- Không dùng index mảng làm identity lưu trữ.

### 4.3 Identity semantics

- Duplicate row/column ID → throw `Duplicate row ID…` / `Duplicate column ID…`.
- Address không tồn tại trong model hiện tại:
  - `beginEdit` → `invalid-cell` (không throw).
  - `setRange`/`extendRange` → `invalid-cell`.
  - `subscribeCell`/`isCellInRange`… tùy API, thường false/no-op.
- `setActiveCell`/`setSelectedCell` với cell không tồn tại: `normalizeCell` trả `null` (clear),
  không throw.
- ID object so sánh theo reference; ID number đặc biệt (`NaN`) dùng SameValueZero.

---

## 5. Store surface (rút gọn có nhóm)

```ts
type GridStore<TRow, TRowId, TColumnId> = {
  // đọc
  getState(): GridState;
  getSelectionState(): GridSelectionState;
  getRange(): ResolvedCellRange | null;
  getNavigationOrder(): GridNavigationOrder;
  getCapabilities(): ResolvedGridCapabilities;
  isCellEditable(cell): boolean;
  getCellVersion(cell): number;
  getHeaderConfig(): GridHeaderConfig;
  getRowHeaderLabel(rowId): string | null;
  getColumnHeaderLabel(columnId): string | null;

  // view
  updateView(update: { rows?; columns? }): DataViewUpdateResult;

  // selection/range
  setActiveCell(cell | null): void;
  setSelectedCell(cell | null): void;
  selectCell(cell | null): void;
  clearSelection(): void;
  setRange(anchor, focus): RangeChangeResult;
  extendRange(focus): ExtendRangeResult;
  replaceRange(range): RangeChangeResult;
  collapseRange(): CollapseRangeResult;
  clearRange(): ClearRangeResult;
  isCellInRange(cell): boolean;

  // header selection
  selectRow(rowId); selectRows(anchor, focus);
  selectColumn(columnId); selectColumns(anchor, focus);
  selectAll();
  isRowSelected(rowId); isColumnSelected(columnId); isAllSelected();
  subscribeRowSelection(rowId, listener);
  subscribeColumnSelection(columnId, listener);

  // editing
  beginEdit(cell, options?): StartEditingResult;
  updateDraft(sessionId, value): UpdateDraftResult;
  commitEdit(sessionId): Promise<CommitResult>;
  cancelEdit(sessionId): CancelEditResult;

  // clipboard
  copySelection(): ClipboardCopyResult;               // sync
  createCutPlan(): ClipboardCutPlanResult;
  applyCut(plan): Promise<ClipboardCutApplyResult>;
  planPaste(data, target?): ClipboardPastePlanResult;
  applyPaste(plan): Promise<ClipboardPasteApplyResult>;
  clearSelectedCells(): Promise<ClearCellsResult>;

  // history
  getHistoryState(): HistoryState;
  subscribeHistory(listener): () => void;
  undo(): Promise<HistoryApplyResult>;
  redo(): Promise<HistoryApplyResult>;
  clearHistory(): void;

  // sizing
  getSizingState(); getColumnWidth(id); getRowHeight(id);
  getColumnSize(id); getRowSize(id);
  startColumnResize(id); updateColumnResize(sessionId, width);
  commitColumnResize(sessionId); cancelColumnResize(sessionId);
  startRowResize(id); updateRowResize(sessionId, height);
  commitRowResize(sessionId); cancelRowResize(sessionId);
  setColumnWidth(id, width); setRowHeight(id, height);
  resetColumnWidth(id); resetRowHeight(id);
  subscribeSizing(listener);
  subscribeColumnSize(id, listener);
  subscribeRowSize(id, listener);

  // lifecycle/subscriptions
  subscribe(listener): () => void;
  subscribeCell(cell, listener): () => void;
  subscribeRange(listener): () => void;
  dispose(): void;
};
```

---

## 6. Selection và range

### 6.1 Setters

| Lệnh                            | Tác động                     | Ghi chú                     |
| ------------------------------- | ---------------------------- | --------------------------- |
| `setActiveCell(cell \| null)`   | chỉ đổi active               | `null` clear active         |
| `setSelectedCell(cell \| null)` | chỉ đổi selected             | `null` clear selected       |
| `selectCell(cell \| null)`      | đổi **cả** active + selected | dùng cho navigation/pointer |
| `clearSelection()`              | clear cả hai                 | no-op nếu đã rỗng           |

Tất cả các lệnh selection:

- throw nếu đang có editing session (`Cannot change selection while editing…`).
- no-op (không throw) nếu `capabilities.selectable === false`.
- được **defer** nếu đang trong notification pass (re-entrant), thực thi sau khi pass xong.
- không notify nếu state không đổi.

### 6.2 Range

- `setRange(anchor, focus)` → set active/selected = focus, range = `{anchor, focus}`.
- `extendRange(focus)` → giữ anchor hiện tại, đổi focus; nếu chưa có range → `no-anchor`.
- `replaceRange(range)` → thay range; validate cả hai endpoint.
- `collapseRange()` → range = null, active/selected = focus cũ; nếu không có range → `no-range`.
- `clearRange()` → range = null, **giữ active**, clear selected; nếu không có range → `no-range`.
- `setRange`/`extendRange` yêu cầu `selectable && rangeSelectable`; nếu thiếu → `disabled`.
- Range commands **không** được defer: gọi trong notification → throw.
- Resolved range:

```ts
type ResolvedCellRange = {
  anchor;
  focus;
  rowStart;
  rowEnd;
  columnStart;
  columnEnd;
  rowDirection: "forward" | "backward" | "none";
  columnDirection: "forward" | "backward" | "none";
};
```

- `isCellInRange(cell)` kiểm tra membership theo navigation order.
- `selectRow`, `selectRows`, `selectColumn`, `selectColumns`, `selectAll` tạo range full-axis.
- `isRowSelected`, `isColumnSelected`, `isAllSelected` suy ra từ resolved range.
- `subscribeRowSelection`/`subscribeColumnSelection` chỉ notify khi trạng thái selected của
  hàng/cột đó đổi (membership), không notify toàn bộ.

### 6.3 Notification của selection/range

- State subscriber được notify **một lần** mỗi transaction.
- Cell subscriber chỉ nhận nếu ô đó đổi active/selected/editing/editable hoặc data version.
- Range change chỉ notify các **observed cell** mà membership thay đổi.
- Header selection chỉ notify hàng/cột bị đổi trạng thái.

---

## 7. Editing lifecycle

### 7.1 Sơ đồ

```text
                 beginEdit
                    │
                    ▼
                 editing ──updateDraft──► editing (revision+1)
                    │
                    │ commitEdit
                    ▼
               validating ──ok──► committing ──ok──► closed + EditChange
                    │                   │
                    │ fail              │ fail
                    ▼                   ▼
               editing (error)     editing (error)
                    ▲                   ▲
                    └──── retry ────────┘

  cancelEdit: editing/validating → closed (draft bỏ, không change)
              committing → commit-in-progress (không cancel)
```

### 7.2 `beginEdit(cell, options?)`

- Nếu đã có session → `session-active` (không tạo session thứ hai).
- Cell không hợp lệ → `invalid-cell`.
- `capabilities.editable === false` hoặc `isCellEditable(cell) === false` → `not-editable`.
- Thành công:
  - set active + selected = cell;
  - clear range;
  - `initialValue = column.getValue(row)`;
  - `draftValue = options.initialDraftValue ?? initialValue` (type-to-edit seed);
  - session id `edit-N`, revision 0, status `editing`, error null.
- `initialDraftValue` được áp **một lần** atomically; ký tự không bị áp hai lần.

### 7.3 `updateDraft(sessionId, value)`

- `Object.is(value, draftValue)` → `unchanged`, không notify.
- Session không tồn tại/sai id → `invalid-session`.
- Đang `committing` → `commit-in-progress` (không cho sửa draft).
- Đang `validating` **vẫn cho sửa**: draft mới được nhận, revision + 1, status về `editing`;
  kết quả validate đang chờ sẽ bị `superseded`.
- Cell mất quyền edit → `not-editable`.
- Hợp lệ → `updated`, revision + 1, status về `editing`, error clear.

### 7.4 `commitEdit(sessionId)`

Thứ tự:

1. Không có session/sai id → `invalid-session`.
2. Đang validating/committing → `commit-in-progress`.
3. Cell mất quyền edit → `not-editable`.
4. `Object.is(draftValue, initialValue)` → đóng session, trả `unchanged`, **không** validate/commit.
5. Chuyển `validating`; gọi `validateEdit` nếu có.
   - fail/throw/reject → `validation-failed`, session giữ draft, error `{phase:"validation"}`.
6. Chuyển `committing`; gọi `commitEdit` nếu có.
   - fail/throw/reject → `commit-failed`, session giữ draft, error `{phase:"commit"}`, retry được.
7. Thành công → đóng session, trả `{status:"committed", change: EditChange}`.
   - `EditChange = { type:"edit-committed", sessionId, cell, previousValue, value }`.
   - Không có event bus; ứng dụng persist từ change này.

**Guard async:** kết quả chỉ được áp nếu `session.id` và `revision` còn khớp. Session bị cancel,
dispose, hoặc thay bằng session mới → `invalid-session`; revision đổi → `superseded`.

### 7.5 `cancelEdit(sessionId)`

- `cancelled`: đóng session, bỏ draft, không change.
- `invalid-session`: không có session.
- `commit-in-progress`: không cho cancel khi đang commit.

### 7.6 Commit result union

```ts
"committed" |
  "unchanged" |
  "validation-failed" |
  "commit-failed" |
  "invalid-session" |
  "superseded" |
  "commit-in-progress" |
  "not-editable";
```

---

## 8. Keyboard engine

### 8.1 Input chuẩn hoá

```ts
type KeyboardInput = {
  key: string;
  shiftKey;
  ctrlKey;
  altKey;
  metaKey;
  isPrintable: boolean;
  isComposing: boolean;
  editorClaimsKey: boolean;
};
```

- Adapter tạo từ DOM event; Core không thấy DOM.
- `isComposing` lấy từ `nativeEvent.isComposing || keyCode === 229`.
- `editorClaimsKey` lấy từ `event.defaultPrevented` (editor đã xử lý).
- `isPrintable` = key tạo đúng một ký tự (Unicode-aware), trừ khi composing.

### 8.2 Intent (trước khi chạy command)

`getKeyboardIntent(input, { editing, hasActiveCell })` quyết định adapter có `preventDefault`
hay không:

- composing / editor-owned / Alt → không claim.
- Ctrl/Meta (trừ Home/End) → không claim.
- đang edit: chỉ Tab/Enter/Escape claim.
- chưa có active cell → không claim.
- có active: arrows/Tab/Enter/F2/Home/End/PageUp/PageDown claim; Escape không claim;
  printable claim.

Adapter chỉ `preventDefault` khi `intent.preventDefault === true`.

### 8.3 Thứ tự resolve trong `handleKeyboardInput`

1. Composition → `ignored` (`composing`).
2. Editor-owned → `ignored` (`editor-owned`).
3. Modifier guard: Ctrl/Alt/Meta (trừ Ctrl/Cmd+Home/End) → `ignored` (`modifier`).
4. Nếu đang edit: Tab/Enter commit trước; Escape cancel; printable bị bỏ qua.
5. Nếu không edit: arrow/Tab/Home/End/PageUp/PageDown di chuyển; Enter/F2 bắt đầu edit;
   printable bắt đầu edit với ký tự làm draft.
6. Không khớp → `ignored` (`unsupported`) hoặc `noop`.

### 8.4 Bảng phím

| Phím                    | Hành vi                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Arrow                   | Di chuyển active, clamp ở biên, không wrap; clear range                              |
| Shift+Arrow             | Mở rộng range từ focus; tại biên không tạo range mới; khi đang edit là no-op         |
| Tab / Shift+Tab         | Commit trước (nếu đang edit), chỉ navigate khi `committed`/`unchanged`; clamp        |
| Enter / Shift+Enter     | Bắt đầu edit khi idle; khi đang edit commit rồi move xuống/lên nếu commit thành công |
| F2                      | Bắt đầu edit ô active; không tạo session trùng                                       |
| Printable               | Bắt đầu edit với `initialDraftValue` = ký tự; bỏ qua nếu đang edit                   |
| Escape                  | Cancel session; không có session → no-op                                             |
| Home / End              | Cột đầu/cuối trong hàng hiện tại                                                     |
| Ctrl/Cmd+Home / End     | Ô đầu/cuối của grid                                                                  |
| PageUp / PageDown       | Di chuyển `pageRowCount` hàng (mặc định 10), clamp                                   |
| Shift+Home/End          | Mở rộng range tới biên hàng                                                          |
| Shift+PageUp/PageDown   | Mở rộng range một trang                                                              |
| Ctrl/Cmd+Shift+Home/End | Mở rộng range tới biên grid                                                          |

- `Ctrl` và `Meta` tương đương; các modifier khác do browser xử lý.
- `pageRowCount` do adapter truyền (`handleKeyboardInput(store, input, { pageRowCount })`);
  giá trị không hợp lệ → 10.
- Tab **không** thoát grid — đây là tradeoff accessibility có chủ đích.

### 8.5 Keyboard result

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

- `ignored.reason`: `composing | editor-owned | modifier | unsupported`.
- `noop.reason`: `no-active-cell | editing-active | no-active-session | invalid-cell |
  commit-in-progress | read-only | selection-disabled | range-disabled`.
- `navigated.navigation`: `{ status: "moved" | "clamped" | "unavailable", from/to/cell, direction }`.
- `commit-blocked` **không bao giờ** navigate.
- `edit-started.initialCharacter` là ký tự seed (hoặc null cho F2/Enter).

---

## 9. Clipboard

### 9.1 Mô hình dữ liệu

```ts
type ClipboardCell = { kind: "value"; value: unknown; text?: string } | { kind: "empty" };

type ClipboardData = { rows: readonly (readonly ClipboardCell[])[] };
```

- TSV là format external **duy nhất** (`text/plain`).
- `text` có mặt trên payload nội bộ copy/cut (do codec serialize); external text không có.
- Ô empty là clear operation; **không** chạy codec parse.

### 9.2 TSV codec

`serializeClipboardData`:

- Cột rộng nhất quyết định width; ô thiếu = empty.
- Field chứa tab/CR/LF/quote hoặc rỗng → bọc `"` và nhân đôi quote.
- Empty cell → field rỗng không quote; empty string value → `""`.

`parseClipboardText`:

- Unquoted empty field = empty cell; quoted empty (`""`) = empty string.
- Rows normalize về width lớn nhất, thêm empty cells.
- Một newline cuối không tạo row thừa.
- Quote chưa đóng, quote trong field không quote, ký tự sau quote đóng → `invalid`.
- Vượt `CLIPBOARD_MAX_TEXT_LENGTH` (5.000.000 ký tự) hoặc `CLIPBOARD_MAX_CELLS` (100.000)
  → `too-large`.

### 9.3 Plan và apply

**Copy** (`copySelection`, sync):

- Không selection → `no-selection`.
- `clipboard.copy === false` → `disabled`.
- Codec serialize lỗi → `codec-failed` kèm cell/error.
- Thành công → `{status:"copied", data, text}`.

**Cut**:

- `createCutPlan()` tạo payload + changes clear + id/version; kiểm tra quyền từng cell.
- `applyCut(plan)`:
  - plan stale/duplicate/in-progress/invalid → từ chối rõ.
  - gọi **một** `commitCellChanges` để clear source; không validate clear.
  - thành công → `cut`, history một operation `cut`.
  - lỗi → không ghi một phần; source giữ nguyên.

**Paste**:

- `planPaste(data, target?)`:
  - target mặc định = active/selected cell.
  - hình chữ nhật vượt biên → `invalid-target`.
  - cell không editable → `not-editable` kèm danh sách.
  - codec parse lỗi → `codec-failed` (toàn bộ paste fail).
  - bỏ các giá trị không đổi (`Object.is`).
- `applyPaste(plan)`:
  - chạy `validateCellChange` (nếu có) cho từng change; fail → `validation-failed` + errors.
  - gọi một `commitCellChanges`; thành công → `pasted`, history một operation `paste`.

**Clear**:

- `clearSelectedCells()` dùng cùng write lock/history channel, không clipboard payload,
  **không validate**, một operation `clear`.
- Trả `cleared | unchanged | no-selection | not-configured | editing-active | in-progress |
  commit-failed | not-editable`.

### 9.4 Plan identity/version

- Mỗi plan có `id` tăng dần và `version` của store tại thời điểm plan.
- `apply` reject nếu:
  - plan id đã apply (`duplicate`),
  - store version đã đổi (`stale`),
  - đang có batch khác (`in-progress`),
  - plan không hợp lệ (`invalid-plan`).
- Danh sách id đã apply bị giới hạn `CLIPBOARD_APPLIED_PLAN_LIMIT = 256`.

### 9.5 Capability + clipboard

- `copy` không yêu cầu editability.
- `cut`/`paste`/`clear` yêu cầu **tất cả** cell liên quan editable; nếu một ô không editable →
  chặn toàn bộ batch, không ghi một phần.
- Clipboard flags độc lập: có thể copy nhưng cấm cut/paste.

---

## 10. History

### 10.1 Nguyên tắc

- Operation-based: chỉ lưu `{ cell, previousValue, value }`, không snapshot toàn grid.
- Một thao tác thành công = một operation:
  - `edit`, `paste`, `cut`, `clear`.
- Không ghi operation cho:
  - validation/commit fail,
  - no-op (giá trị không đổi),
  - cancel.
- History state tách khỏi `GridState`; có subscription riêng `subscribeHistory`.
- Default limit 100; `limit: 0` hoặc `enabled:false` → tắt.
- Operation mới clear redo stack.
- Stack chỉ di chuyển **sau khi** ứng dụng commit thành công.

### 10.2 `recordCommittedValues`

Mặc định `false`.

Trong React với immutable state, tại thời điểm commit callback chạy, store có thể vẫn thấy giá trị
cũ. Khi `recordCommittedValues: true`, Core ghi giá trị **đích** (target) nếu:

- giá trị hiện tại trong model vẫn bằng `previousValue`, và
- `previousValue !== value`.

Simple API bật option này.

### 10.3 Undo/redo

`undo()` / `redo()`:

1. `disabled` nếu history tắt.
2. `editing-active` nếu đang edit.
3. `not-configured` nếu không có `commitCellChanges`.
4. `in-progress` nếu batch khác đang chạy.
5. `empty` nếu stack rỗng.
6. `not-editable` nếu grid read-only hoặc target cell không editable (kèm cells).
7. Conflict check:
   - undo: giá trị hiện tại phải bằng `value` đã lưu;
   - redo: phải bằng `previousValue`.
   - lệch → `conflict` kèm `{cell, expectedValue, actualValue}[]`, **không ghi đè**.
8. Resolve changes → gọi `commitCellChanges` một lần.
9. Thành công → pop/push stack, refresh history, `touchDataCells` (version + notify đúng ô).
10. Không revalidate (theo thiết kế); ứng dụng có thể từ chối trong callback.

`clearHistory()` xóa cả hai stack, no-op nếu đã rỗng.

### 10.4 History result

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

---

## 11. Sizing và headers

### 11.1 Sizing defaults

| Hằng                   | Giá trị |
| ---------------------- | ------- |
| `DEFAULT_COLUMN_WIDTH` | 160     |
| `DEFAULT_ROW_HEIGHT`   | 36      |
| `MIN_COLUMN_WIDTH`     | 48      |
| `MAX_COLUMN_WIDTH`     | 1200    |
| `MIN_ROW_HEIGHT`       | 24      |
| `MAX_ROW_HEIGHT`       | 600     |

- Có thể override `defaultColumnWidth`, `defaultRowHeight`, `minimumColumnWidth`,
  `maximumColumnWidth`, `minimumRowHeight`, `maximumRowHeight`.
- `default` phải nằm trong min/max, nếu không throw `RangeError`.
- `sizing.columnWidths` / `rowHeights` là `Map` khởi tạo; ID không tồn tại bị bỏ qua; width/height
  phải finite positive, sau đó clamp theo constraints.
- `column.minWidth/maxWidth` hoặc `rowSizing(row).minHeight/maxHeight` cung cấp constraints.

### 11.2 Resize session

- `startColumnResize(columnId)` → `started` | `resize-active` | `invalid-column`.
- `updateColumnResize(sessionId, width)` → clamp vào min/max; trả `updated`/`unchanged`/
  `invalid-size`/`invalid-session`.
- `commitColumnResize` ghi width, tăng sizing version, gọi `onColumnWidthsChange`.
- `cancelColumnResize` bỏ session.
- Row tương tự.
- Resize **không**:
  - vào history,
  - đổi selection,
  - commit/cancel editor.
- Sizing state tách khỏi `GridState`; có `subscribeSizing`, `subscribeColumnSize`,
  `subscribeRowSize`.
- Resize session bị hủy nếu target bị remove hoặc constraints đổi trong `updateView`.

### 11.3 Headers

```ts
type GridHeaderConfig = {
  showRowHeaders: boolean; // default true
  showColumnHeaders: boolean; // default true
  showCornerHeader: boolean; // default true nếu cả hai hiển thị
  rowHeaderWidth: number; // default 48
  columnHeaderHeight: number; // default 30
};
```

- `columnIndexToLabel(1)` = `A`, `26` = `Z`, `27` = `AA`.
- `getRowHeaderLabel(rowId)` = số hàng 1-based; `getColumnHeaderLabel` = chữ cái.
- Label là display-only; identity vẫn là ID.
- Header config được normalize khi tạo store và không đổi qua `updateView`.
- Header selection (`selectRow/selectColumn/selectAll`) dùng range nội bộ; chỉ hoạt động khi
  `selectable && rangeSelectable`.

---

## 12. Capabilities

### 12.1 Resolve

Mọi field mặc định `true`:

```ts
{
  editable: true,
  selectable: true,
  rangeSelectable: true,
  clipboard: { copy: true, cut: true, paste: true },
}
```

`getCapabilities()` trả object frozen; `isCellEditable(cell)` là quyết định cuối cùng cho ô.

### 12.2 Thứ tự ưu tiên

1. `editable:false` chặn mọi editing path, bất kể `isCellEditable`.
2. `isCellEditable` chỉ chạy khi `editable:true`; nhận row/rowId/columnId hiện tại; throw → false;
   không cache.
3. `selectable:false` chặn selection (setters no-op, range trả `disabled`, header selection
   `disabled`), nhưng không đổi editability.
4. `rangeSelectable:false` vẫn cho chọn một ô; chặn range/pointer-drag/Shift+Click/header
   select-all.
5. Clipboard flags độc lập; copy không hàm ý edit.

### 12.3 Enforcement matrix

| Hành động                   | Điều kiện                                           |
| --------------------------- | --------------------------------------------------- |
| `beginEdit`                 | editable + cell editable                            |
| `updateDraft`/`commitEdit`  | session cell còn editable                           |
| selection setters           | selectable (no-op nếu false)                        |
| range/header selection      | selectable + rangeSelectable                        |
| copy                        | clipboard.copy                                      |
| cut                         | clipboard.cut + editable + tất cả cell editable     |
| paste                       | clipboard.paste + editable + tất cả target editable |
| clear                       | editable + tất cả cell editable                     |
| undo/redo                   | editable + tất cả target editable                   |
| pointer drag/keyboard range | selectable + rangeSelectable                        |

### 12.4 Read-only và ARIA

- Grid `editable:false` → adapter thêm `aria-readonly` trên container.
- Cell không editable → `aria-readonly`.
- **Không** tự thêm `aria-disabled`; không có capability “disabled” đầy đủ.

### 12.5 Capability thay đổi

- Capabilities cố định cho instance.
- `updateView` có thể làm cell mất quyền edit (do row/column mới hoặc `isCellEditable` thay đổi).
  Khi đó session đang mở bị **cancel**; cell nhận data/permission change notification.
- React Simple API đổi capability → recreate instance.

---

## 13. Dynamic data view (`updateView`)

### 13.1 Input/Output

```ts
updateView({ rows?, columns? }): {
  status: "updated" | "unchanged";
  selection: "preserved" | "clamped" | "cleared";
  editing: "preserved" | "cancelled";
  version: number;
}
```

- Omitted dimension giữ nguyên.
- Nếu cả hai tham chiếu không đổi → `unchanged` (không tăng version).
- Nếu truyền array mới cùng nội dung → vẫn `updated`, nhưng chỉ cell có `getValue` đổi
  (`Object.is`) mới tăng data version/notify.
- Validate **toàn bộ** trước khi mutate: duplicate ID, sizing constraints → throw, state cũ nguyên vẹn.

### 13.2 Selection

- Active/selected còn tồn tại → giữ nguyên.
- Một ô bị remove → clamp về hàng/cột gần nhất tại vị trí cũ → `clamped`.
- Không còn ô hợp lệ → clear → `cleared`.
- Nếu active hoặc selected bị clamp, cả hai được đồng bộ về active mới.
- Range chỉ giữ nếu cả anchor và focus còn; nếu không → `null` (collapse) và báo `clamped`.
- Bounds/direction được recompute theo order mới.

### 13.3 Editing

- Editing cell còn trong view → giữ session id + draft qua replace/reorder.
- Editing cell bị remove → cancel.
- Nếu đang `validating`/`committing` và row/column object bị thay (modelChanged) → cancel để tránh
  áp kết quả async lên model cũ.
- Nếu cell mất quyền edit → cancel.
- **Không bao giờ auto-commit** vì updateView.

### 13.4 History

- Không rewrite/xóa history.
- Operation trỏ tới cell đã remove → `invalid-cell`.
- Nếu ID được thêm lại, operation có thể áp dụng tiếp, subject to conflict check.

### 13.5 Sizing/headers

- Width/height giữ theo ID; clamp theo constraints mới; prune ID bị remove.
- ID mới dùng default.
- Header labels/range bounds recompute theo order mới.
- Resize session bị hủy nếu target/constraints đổi.

### 13.6 Notification

- Changed cells: một data version mới.
- Permission-changed cells: notify dù value không đổi.
- Removed cells: subscription bucket bị xóa.
- Header subscriptions: notify khi label/index đổi.
- Range membership: recompute qua reorder/insert/remove.

### 13.7 Sorting/filtering

Core **không** sort/filter. Ứng dụng tính rows/columns mới rồi gọi `updateView`. Đây là lý do
`updateView` tồn tại thay vì recreate store.

---

## 14. Notification, subscription, performance

### 14.1 Các kênh

| Kênh                                                           | Ai dùng                     | Nội dung                                               |
| -------------------------------------------------------------- | --------------------------- | ------------------------------------------------------ |
| `subscribe`                                                    | toolbar/status, broad state | `GridState`                                            |
| `subscribeCell(cell)`                                          | từng cell                   | thay đổi active/selected/editing/editable/data version |
| `subscribeRange`                                               | range UI/announcements      | range membership/resolved range                        |
| `subscribeHistory`                                             | undo/redo UI                | history state                                          |
| `subscribeSizing` / `subscribeColumnSize` / `subscribeRowSize` | sizing UI                   | sizing state/size                                      |
| `subscribeRowSelection` / `subscribeColumnSelection`           | header UI                   | selected theo hàng/cột                                 |
| React `subscribeView`                                          | screen-level view           | rows/columns/version                                   |

### 14.2 Quy tắc notify

- Snapshot listener **trước** khi notify: subscriber thêm trong transaction không nhận transaction
  đó.
- State subscriber: một lần/transaction.
- Cell subscriber: chỉ cell bị ảnh hưởng; dedupe tuyến tính bằng `Map<rowId, Set<columnId>>`
  (không `Array.some`).
- Draft-only: cell subscriber có thể được gọi (vì editing state) nhưng snapshot
  active/selected/editing/editable/dataVersion không đổi → React không rerender.
- Không notify khi no-op.
- `dispose()` clear listener; subscribe/unsubscribe idempotent; unsubscribe sau dispose an toàn.

### 14.3 Re-entrancy

- Selection command gọi trong notification → **defer** đến sau pass hiện tại.
- Editing command trong notification → throw.
- Range command trong notification → throw.
- `updateView` trong notification → throw.
- `dispose()` làm mọi update/subscribe sau đó throw (`Grid store has been disposed.`).

### 14.4 Per-cell data version

- `getCellVersion(cell)` trả 0 nếu chưa đổi.
- `touchDataCells(changes)` tăng `state.version` một lần và set dataVersion cho từng cell, notify
  đúng các cell đó.
- Dùng cho paste/cut/undo/redo và updateView.
- Adapter dùng dataVersion trong snapshot để rerender cell dù active/selected/editing không đổi.

### 14.5 Benchmark invariants

- Single-cell update: chỉ target render, **0 unrelated**.
- Draft-only: không rerender cell.
- Range 51×2: 102 cell render, không phải toàn grid.
- Large-range notification tuyến tính, không quadratic.
- Edit commit với 10k subscriber: dưới 1ms (mục tiêu mềm).

---

## 15. Dispose

- `dispose()`:
  - clear tất cả listener (state, cell, range, history, sizing, header selection);
  - clear session/plan/stacks;
  - đánh dấu disposed.
- Sau dispose:
  - mọi command/update throw `Grid store has been disposed.`;
  - `unsubscribe` vẫn an toàn;
  - async result đang chờ bị bỏ (`invalid-session`/không áp dụng).
- Adapter React gọi `dispose()` khi unmount thật (không phải Strict Mode cleanup tạm).

---

## 16. Invariants — checklist để đánh giá một thay đổi Core

1. Identity là `{rowId, columnId}`; không dùng index cho state bền vững.
2. Tối đa một active, selected, range, editing session.
3. Selection thay đổi throw khi đang edit.
4. Draft không bao giờ ghi vào row.
5. Validate trước commit; fail giữ session + draft.
6. Async result guard bằng session id + revision.
7. No-op im lặng; không tăng version (trừ batch clipboard thành công).
8. Notification theo ô; không notify cell không liên quan.
9. Core DOM-free, framework-free.
10. Chỉ ứng dụng ghi rows, qua callback.
11. `updateView` atomic; lỗi không mutate.
12. Capability gate mọi mutation.
13. Range raw `{anchor, focus}`, bounds suy ra từ order.
14. History chỉ previous/new values; một operation/thao tác thành công.
15. Undo/redo conflict-check, stack chỉ move sau success, không revalidate.
16. Clipboard plan có id/version; stale/duplicate/in-flight bị reject.
17. Cut clear không validate; paste validate.
18. Dedupe affected cells tuyến tính; per-cell version cho data-only.
19. `dispose()` an toàn, idempotent unsubscribe.
20. Không thêm dependency/state library nếu chưa có ADR + benchmark.

---

## 17. Anti-patterns trong Core

| Không làm                             | Làm                                     |
| ------------------------------------- | --------------------------------------- |
| Lưu active/edit theo index            | `CellAddress`                           |
| Ghép ID thành string key              | nested `Map` theo ID thật               |
| Mutate row khi draft đổi              | giữ draft trong session                 |
| Commit trước validate                 | validate → commit                       |
| Áp async result cũ                    | check session id + revision             |
| Import React/DOM                      | giữ Core thuần                          |
| Query DOM focus                       | adapter lo focus                        |
| Global singleton store                | factory mỗi instance                    |
| Hủy edit khi cell unmount             | giữ session, adapter remount            |
| Notify toàn bộ cell khi selection đổi | chỉ cell đổi active/selected/membership |
| Dùng index cho range bounds           | resolve ID theo navigation order        |
| System clipboard trong Core           | plan trong Core, event ở React          |
| Mutate rows khi cut/paste/undo        | `commitCellChanges`                     |
| Snapshot toàn grid cho history        | previous/new values                     |
| Record failed/no-op/cancel            | chỉ record thành công                   |
| `Array.some` trong hot path           | nested Map/Set                          |
| Trả global data version cho mọi cell  | per-cell data version                   |
| Tối ưu không benchmark                | đo trước/sau                            |

---

## 18. Hướng dẫn viết adapter mới (Vue/Svelte)

Adapter mới cần:

1. Tạo một `createGridStore` cho mỗi instance, ngoài render/lifecycle.
2. Chuyển DOM event thành `KeyboardInput`:
   - `isComposing = nativeEvent.isComposing || keyCode === 229`;
   - `editorClaimsKey = defaultPrevented`;
   - `isPrintable` theo Unicode code point.
3. Gọi `getKeyboardIntent` để quyết định `preventDefault`; chỉ prevent khi intent true.
4. Gọi `handleKeyboardInput(store, input, { pageRowCount })`; áp focus theo result.
5. Giữ registry element theo `{rowId, columnId}`; pending focus latest-request-wins + timeout;
   fallback container.
6. Render editor chỉ cho cell đang edit; editor gọi `registerFocusTarget`; commit/cancel tường minh.
7. Dùng `getState`/`subscribe`, `getCellVersion`/`subscribeCell` cho snapshot; đảm bảo snapshot
   stable/cached.
8. Clipboard: dùng ClipboardEvents (không system API) + typed cache; Core plan/serialize.
9. History: gọi `undo/redo` trên store; shortcut Ctrl/Cmd+Z/Shift+Z/Ctrl+Y; bỏ qua editor target.
10. Không expose Core types trong public declaration; adapter sở hữu type public.
11. A11y: real focus + roving tabindex; chỉ phát ARIA từ dữ liệu app cung cấp.
12. Test: identity, subscription granularity, editing lifecycle, keyboard/IME, range, clipboard,
    history, dispose, virtualization focus.

---

## 19. Ví dụ Core trực tiếp (không React)

```ts
import { createGridStore } from "@zealakit/datagrid-core";

const rows = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
];

const store = createGridStore({
  rows,
  columns: [
    { id: "name", getValue: (row) => row.name },
    { id: "role", getValue: (row) => row.role },
  ],
  getRowId: (row) => row.id,
  validateEdit: ({ value }) =>
    String(value ?? "").trim() ? { valid: true } : { valid: false, error: "Required" },
  commitEdit: ({ row, column, value }) => {
    // Ứng dụng tự ghi dữ liệu; Core không mutate row.
    (row as Record<string, unknown>)[String(column.id)] = value;
  },
  commitCellChanges: (changes) => {
    for (const change of changes) {
      (change.row as Record<string, unknown>)[String(change.column.id)] = change.value;
    }
  },
  history: { enabled: true, limit: 100 },
});

store.selectCell({ rowId: 1, columnId: "name" });
const started = store.beginEdit({ rowId: 1, columnId: "name" });
if (started.status === "started") {
  store.updateDraft(started.session.id, "Ada Lovelace");
  const result = await store.commitEdit(started.session.id);
  if (result.status === "committed") {
    console.log(result.change);
  }
}

const copied = store.copySelection();
if (copied.status === "copied") {
  console.log(copied.text); // TSV
}
```

---

## 20. Đọc tiếp

- Adapter React và API công khai: [`03-react-adapter.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/03-react-adapter.md)
- Kiểm thử, benchmark, release: [`04-van-hanh-va-release.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/04-van-hanh-va-release.md)
