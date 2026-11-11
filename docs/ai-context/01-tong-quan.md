# Zealakit Data Grid — Tổng quan dự án

> Tài liệu tri thức dành cho việc huấn luyện/ngữ cảnh hoá một trợ lý AI (ChatGPT, custom GPT, RAG)
> để hiểu **tổng thể và chi tiết** dự án Zealakit Data Grid.
>
> Bộ tài liệu gồm 4 phần:
>
> 1. `01-tong-quan.md` — bức tranh tổng thể, mô hình miền, bản đồ repository, thuật ngữ.
> 2. `02-kien-truc-core.md` — engine `packages/core` chi tiết.
> 3. `03-react-adapter.md` — adapter `packages/react`, ba lớp API (Hooks & Functions, Base Components, Prebuilt Components), API reference.
> 4. `04-van-hanh-va-release.md` — kiểm thử, benchmark, quy trình release, giới hạn, FAQ.
>
> Kèm `chatgpt-context-pack.vi.md` — bản rút gọn để dán vào system prompt/custom instructions.

---

## 0. Tư liệu này được chụp tại thời điểm nào?

- Repository: `zealakit/datagrid` (monorepo pnpm).
- Commit gần nhất khi tổng hợp: `bca397c` — _update: finalize v1.0 interactions, context menu,
  auto-fit, and playground cleanup_.
- Public React API được tổ chức thành ba lớp dưới một entry point: **Hooks & Functions**,
  **Base Components**, và **Prebuilt Components** (`<DataGrid>`). “Simple API” cũ tương ứng
  Prebuilt Components; “Advanced API” cũ tương ứng Hooks & Functions + Base Components.
- Phiên bản package công khai: `@zealakit/datagrid-react@1.0.0` (chưa publish).
- Kết quả kiểm thử tại thời điểm chụp: **49 test file / 657 test pass** (`pnpm test`), gồm Core,
  React adapter và playground unit tests.
- Tài liệu `AGENTS.md`, `CLAUDE.md`, `.agent/SKILL.md` vẫn ghi “Phase 13 — v1.0.0-beta.1”. Đây là
  **thông tin cũ** so với code/package hiện tại (đã là `1.0.0` + `RELEASE_READINESS.md`).
  Khi có xung đột, ưu tiên theo thứ tự: code đang chạy → `packages/*/README.md` →
  `RELEASE_READINESS.md` → `AGENTS.md`/`CLAUDE.md`.

---

## 1. Dự án là gì?

**Zealakit Data Grid** là một **headless data grid** cho trải nghiệm dữ liệu kiểu bảng tính
(spreadsheet-like): chọn ô, chọn vùng, chỉnh sửa, điều hướng bàn phím, clipboard, undo/redo,
resize cột/hàng — **nhưng không sở hữu markup, CSS hay editor UI của ứng dụng**.

Một câu:

> Một engine không phụ thuộc framework, cộng một adapter mỏng cho mỗi framework; ứng dụng giữ
> toàn quyền về giao diện và dữ liệu, thư viện giữ state machine tương tác.

Điểm khác biệt cốt lõi so với các grid “có sẵn giao diện”:

- Không có `<DataGrid />` tự render bảng ở API nền tảng (Advanced API). Ứng dụng tự viết
  `<table>`/`<div>`, tự gắn prop.
- Không có CSS/theme đi kèm; không có editor library; không có virtualizer tích hợp.
- Không có event bus. Mọi command trả về **kết quả discriminated union**; commit thành công trả
  về `EditChange`.
- Dữ liệu hàng luôn do ứng dụng sở hữu. Core chỉ đọc qua `column.getValue`, không bao giờ ghi
  vào row.

---

## 2. Vấn đề dự án giải quyết

Khi tự xây một bảng dữ liệu có hành vi bảng tính, các khó khăn thường gặp:

| Vấn đề                                                                  | Cách Zealakit giải quyết                                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| State tương tác rối (ô active, ô selected, vùng chọn, editor đang mở)   | Một store/instance với **một** state machine; tối đa một active, một selected, một range, một editing session |
| Dùng index mảng làm identity → mất selection khi sort/filter/virtualize | Identity logic `{ rowId, columnId }` từ `getRowId` + column `id`; index không bao giờ là identity             |
| Editor commit ngoài ý muốn khi blur/unmount/scroll                      | Commit/cancel **tường minh**; không commit on blur/unmount; session sống độc lập với DOM                      |
| Validation/commit async bị race                                         | Kết quả async được guard bằng `sessionId` + `revision`; kết quả cũ bị `superseded`/`invalid-session`          |
| Mỗi lần sửa làm rerender cả grid                                        | Subscription theo từng ô + `dataVersion` theo ô; draft-only không rerender cell                               |
| Clipboard/undo ghi dữ liệu trực tiếp vào nguồn                          | Core lập **plan**, ứng dụng thực thi batch callback; history lưu previous/new values                          |
| Sort/filter làm mất editor hoặc range                                   | `updateView` atomic, giữ identity, clamp/cancel có báo cáo; Core không tự sort/filter                         |

---

## 3. Sáu nguyên tắc thiết kế bất biến

1. **Identity logic, không phải vị trí.** Ô là `{ rowId, columnId }`. ID hàng lấy từ `getRowId`;
   ID cột lấy từ column `id`. Trùng ID bị từ chối ngay khi tạo store/update view.
2. **Một thứ mỗi loại.** Mỗi instance có tối đa một ô active, một ô selected, một range thô
   (`{ anchor, focus }`), một editing session. Selection bị “đóng băng” khi đang edit.
3. **Draft không phải dữ liệu.** Session giữ `initialValue` + `draftValue` + `revision`. Row chỉ
   đổi khi ứng dụng chấp nhận commit (qua `commitEdit` hoặc `commitCellChanges`).
4. **Hoàn tất tường minh.** Validate trước commit; editor phải gọi `commit()`/`cancel()`. Blur,
   unmount, virtual scroll không được tự commit.
5. **Core không biết DOM.** Không `document`, `window`, `HTMLElement`, keyboard event, focus,
   portal, IME, system clipboard trong Core. Adapter Việt hoá sự kiện thành input chuẩn.
6. **Đo trước khi tối ưu.** Per-cell data versions thay vì memoization toàn cục; mọi thay đổi
   đường notify phải có benchmark trước/sau và test chứng minh cell không liên quan không render.

---

## 4. Ai dùng và dùng khi nào?

**Phù hợp khi:**

- Cần bảng dữ liệu có hành vi spreadsheet nhưng giao diện phải khớp design system riêng.
- Cần kiểm soát editor (Ant Design, MUI, shadcn/ui, input tự viết…).
- Cần dữ liệu lớn với virtualizer do ứng dụng quản lý (TanStack Virtual, windowing tự viết…).
- Cần audit rõ ràng: state nào thư viện giữ, state nào ứng dụng giữ.
- Cần undo/redo theo operation, clipboard TSV có codec kiểu dữ liệu.

**Không phù hợp khi:**

- Muốn một component “pin vào là chạy”, có sẵn toolbar, filter UI, theme, menu.
- Cần sorting/filtering/pagination tích hợp sẵn (thư viện cố tình không làm).
- Cần bảng chỉ để hiển thị dữ liệu tĩnh, không có tương tác spreadsheet.
- Cần Vue/Svelte ngay (mới là skeleton, chưa triển khai).

---

## 5. Trạng thái phát hành

- **Phiên bản:** `1.0.0` (`packages/react/package.json`), changelog đã generate.
- **Package publishable duy nhất:** `@zealakit/datagrid-react`.
- **Private:** `@zealakit/datagrid-core`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`,
  playground.
- **Đã publish chưa?** Chưa. `RELEASE_READINESS.md` kết luận _READY WITH KNOWN LIMITATIONS_;
  còn 3 cổng quy trình bên ngoài: CI trên GitHub xanh, maintainer cho phép publish/tag, xác nhận
  các giới hạn accessibility/hydration.
- **Simple API:** đã có trong code và build `dist`, nhưng đang là thay đổi **chưa release**
  (5 changeset minor/patch đang chờ). Vì vậy khi mô tả package 1.0.0 trên npm, Simple API nên
  được ghi là “có trong source/build hiện tại, chưa phát hành chính thức”.
- **Compatibility đã kiểm:** React 19.3.1 và React 18.3.1; TypeScript 5.9 (và cấu hình repo dùng
  TS 7). SSR đã kiểm; **hydration chưa được xác minh**.
- **Kích thước build hiện tại:** `dist/index.js` ~301 KB raw (~47.7 KB gzip),
  `dist/index.d.ts` ~82 KB raw (~15.4 KB gzip); không runtime dependency, React là peer.

---

## 6. Bản đồ package

| Package                               | Vai trò                                             | Publish                 | Build                                          |
| ------------------------------------- | --------------------------------------------------- | ----------------------- | ---------------------------------------------- |
| `@zealakit/datagrid-core`             | Engine framework-agnostic, DOM-free, source-only    | Không (`private: true`) | `tsc --noEmit` (chỉ typecheck, không tạo dist) |
| `@zealakit/datagrid-react`            | Adapter React công khai, ESM, bundle Core bên trong | Có                      | Rslib + API Extractor                          |
| `@zealakit/datagrid-vue`              | Skeleton, chưa triển khai                           | Không                   | typecheck                                      |
| `@zealakit/datagrid-svelte`           | Skeleton, chưa triển khai                           | Không                   | typecheck                                      |
| `@zealakit/datagrid-playground-react` | Vite + React playground/development app             | Không                   | Vite                                           |

**Quan hệ phụ thuộc:** adapter → core. Core là `devDependency` của React (không phải runtime
dependency), được Rslib inline vào `packages/react/dist`. React là `peerDependency` và được
externalize.

---

## 7. Kiến trúc tổng thể

```text
┌──────────────────────────────────────────────────────────────────┐
│ ỨNG DỤNG (data, markup, CSS, editor components, virtualizer)     │
│  - rows/columns/getRowId                                         │
│  - onCellChange / onCellsChange / commitEdit / commitCellChanges │
│  - <table>/<div>, scroll container, toolbar, context-menu UI     │
└───────────────────────────────┬──────────────────────────────────┘
                                │ props / callbacks
┌───────────────────────────────▼──────────────────────────────────┐
│ ADAPTER (packages/react)                                         │
│  - createDataGrid → DataGrid wrapper (public type)               │
│  - hooks/useSyncExternalStore + per-cell subscriptions           │
│  - DOM keyboard/pointer/clipboard events → normalized input      │
│  - focus manager (stable IDs, pending focus, timeout)            │
│  - components (<Grid>, <GridCell>, <GridEditor>…), Simple API    │
│  - a11y props, announcements, frozen layout, auto-fit            │
└───────────────────────────────┬──────────────────────────────────┘
                                │ commands + snapshots
┌───────────────────────────────▼──────────────────────────────────┐
│ CORE (packages/core, private)                                    │
│  identity | types | store | editing | keyboard | clipboard |     │
│  history | sizing | headers                                      │
│  - selection/range, editing sessions, navigation order           │
│  - capability enforcement, clipboard plans, undo/redo stacks     │
│  - per-cell versions + granular notification                     │
│  KHÔNG DOM, KHÔNG framework, KHÔNG mutate rows                   │
└──────────────────────────────────────────────────────────────────┘
```

### Luồng một sự kiện bàn phím

```text
keydown (React)
  → useDataGridKeyboard chuẩn hoá KeyboardInput
  → getKeyboardIntent quyết định có preventDefault
  → handleKeyboardInput(store, input) (async)
  → Core trả KeyboardResult (navigated / edit-started / commit-completed…)
  → adapter requestFocus(cell, reason) và/hoặc callback onResult
  → store notify → cell subscribers render lại đúng ô liên quan
```

### Luồng một lần commit sửa

```text
Editor gọi commit()
  → grid.commitEdit(sessionId)
  → Core: draft === initial?  → "unchanged", đóng session, không validate/commit
  → Core: validateEdit (sync/async) → fail: "validation-failed", session giữ draft
  → Core: commitEdit callback (sync/async) → fail: "commit-failed", session giữ draft
  → Core: đóng session, trả EditChange trong result "committed"
  → Ứng dụng tự ghi dữ liệu trong callback; grid không ghi hộ
```

---

## 8. Mô hình miền (domain model)

### 8.1 Row, column, cell

```ts
type GridColumn<TRow, TColumnId> = {
  readonly id: TColumnId;
  readonly getValue: (row: TRow) => unknown;
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly clipboardCodec?: { serialize?: (v) => string; parse?: (t) => unknown };
};

type CellAddress<TRowId, TColumnId> = { readonly rowId: TRowId; readonly columnId: TColumnId };
```

- `getRowId(row, index)` phải trả về ID **ổn định và duy nhất**.
- Column `id` là identity; thứ tự cột chỉ là thứ tự hiển thị/navigation.
- ID có thể là string, number, object… Core dùng `Map`/`Set` (SameValueZero): `NaN` khớp `NaN`,
  `-0` khớp `0`; object ID so sánh theo tham chiếu.
- Trùng row ID hoặc column ID → throw ngay khi tạo store hoặc `updateView` (trước khi mutate state).

### 8.2 “Một thứ mỗi loại”

| Thành phần     | Ý nghĩa                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `activeCell`   | Ô có focus logic; là tab stop duy nhất trong grid                                              |
| `selectedCell` | Ô selected/focus của vùng chọn; với range, đây là `focus`                                      |
| `range`        | `{ anchor, focus }` thô; bounds/direction được suy ra từ navigation order                      |
| `editing`      | Session duy nhất, có `id`, `cell`, `initialValue`, `draftValue`, `revision`, `status`, `error` |

`selectCell(cell)` đặt **cả** active và selected trong một transaction. `setActiveCell` chỉ đổi
active; `setSelectedCell` chỉ đổi selected; truyền `null` để clear từng trường.

### 8.3 Range

- Anchor = điểm bắt đầu; focus = điểm kéo đến.
- `setRange`, `extendRange`, `replaceRange`, `collapseRange`, `clearRange`.
- Bounds (`rowStart/rowEnd/columnStart/columnEnd`) và hướng (`forward/backward/none`) được resolve
  theo **navigation order hiện tại**, không lưu index.
- Shift+Arrow mở rộng range; arrow thường/Tab thu gọn range.
- Range chỉ tồn tại khi cả hai endpoint còn trong view; nếu một endpoint biến mất → collapse về
  `null` và báo `clamped`.
- `selectRow/selectRows/selectColumn/selectColumns/selectAll` tạo range phủ toàn hàng/cột/grid
  (yêu cầu `selectable` + `rangeSelectable`).

### 8.4 Editing session

```ts
type EditingSession = {
  id: EditingSessionId; // "edit-1", "edit-2"… unique per instance, không tái sử dụng
  cell: CellAddress;
  initialValue: unknown; // giá trị lúc bắt đầu
  draftValue: unknown; // giá trị đang sửa
  revision: number; // tăng mỗi lần draft đổi; dùng để chống race
  status: "editing" | "validating" | "committing";
  error: { phase: "validation" | "commit"; cause: unknown } | null;
};
```

- So sánh giá trị bằng `Object.is` (primitive theo giá trị, `NaN === NaN`, `-0 !== 0`, object theo
  reference). Không deep-clone, không structural compare.
- `commitEdit` khi draft bằng initial → `unchanged`, đóng session, **bỏ qua** validation/commit.
- Draft đổi trong lúc validate → revision tăng, session về `editing`, kết quả validate cũ thành
  `superseded`.

### 8.5 Clipboard plan và history operation

- Clipboard plan có `type` (`cut`/`paste`), `id`, `version`, `data`, `target`, `changes`.
  Plan cũ/trùng/đang chạy bị từ chối (`stale`, `duplicate`, `in-progress`).
- History operation có `type` (`edit`/`paste`/`cut`/`clear`), `id`, `changes[]` với
  `{ cell, previousValue, value }`. Không lưu snapshot toàn grid.

### 8.6 Snapshot và version

- `getState()` trả về snapshot **immutable, cached**; không allocate mỗi lần đọc.
- `version` tăng một lần cho mỗi transaction làm đổi state.
- Mỗi ô có `dataVersion` riêng (`getCellVersion`) để adapter rerender khi dữ liệu đổi mà
  active/selected/editing không đổi (paste, undo, updateView).
- No-op không notify, không tăng version (trừ batch clipboard thành công — có tăng version).

---

## 9. Phân chia trách nhiệm

| Ứng dụng sở hữu                                                | Thư viện sở hữu                                                           |
| -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Markup (`<table>`, `<div>`, CSS), scroll container             | Ô nào active/selected/đang edit                                           |
| Row data, storage, persistence                                 | Điều hướng bàn phím và di chuyển focus                                    |
| Editor components (input, select, date, popover…)              | Vòng đời edit: start → validate → commit/cancel                           |
| Quyết định ghi dữ liệu (`commitEdit`, `commitCellChanges`)     | Selection, range, clipboard plan, undo/redo stack                         |
| Sorting/filtering/pagination (tính row array rồi `updateView`) | Tính atomic của view update, clamp/cancel có báo cáo                      |
| Virtualizer/windowing, `scrollToCell`                          | Focus request, pending focus, timeout, fallback                           |
| Toolbar, context-menu UI, toast/status bar                     | Context-menu state/actions/execute; announcement region                   |
| Nhãn ARIA, accessible name, error message                      | ARIA role/relationship cơ học; `aria-selected`, `aria-readonly`, tabIndex |
| Capability policy (ai được sửa)                                | Capability enforcement trong Core                                         |
| CSS cho frozen layout                                          | Tính sticky style/offset/z-index                                          |

---

## 10. Ma trận tính năng

### Đã triển khai

- Identity `{ rowId, columnId }`, chống trùng ID, navigation order ổn định.
- Store immutable snapshot, per-cell subscription, range subscription, view subscription,
  history subscription, sizing subscription.
- Selection một ô + range; pointer drag; Shift+Arrow; Shift+Click; chọn hàng/cột/toàn grid;
  header selection.
- Editing session đầy đủ; validate sync/async; commit sync/async; stale guards; type-to-edit;
  F2/Enter/Escape/Tab; editor a11y.
- Keyboard navigation: arrows, Home/End, Ctrl/Cmd+Home/End, PageUp/PageDown, Tab/Shift+Tab,
  Enter/Shift+Enter, Shift+Arrow range, grid entry.
- Clipboard TSV: copy/cut/paste/clear; codec theo cột; atomic batch; plan versioning; giới hạn
  kích thước; ClipboardEvents ở React; command API cho toolbar.
- History: operation-based, undo/redo, conflict check, limit, clear, `recordCommittedValues`.
- Capabilities: `editable`, `selectable`, `rangeSelectable`, clipboard copy/cut/paste;
  `isCellEditable` theo từng ô; read-only ARIA.
- Dynamic data view: `updateView({ rows?, columns? })`, atomic, giữ identity, clamp/cancel,
  version theo ô.
- Sizing: default/min/max theo cột/hàng; resize session; keyboard resize; auto-fit (DOM + hook).
- Headers: row/column/corner, label A/B/C, cấu hình hiển thị/kích thước.
- Context menu headless: Copy/Paste/Cut/Clear/Select all + custom actions; capability-aware.
- Announcements live region; frozen rows/columns/header sticky helpers.
- Virtualization integration: app-owned window + `scrollToCell` + `focusTimeoutMs`.
- React Components API; Advanced hooks API; Simple managed `<DataGrid>`.
- Custom editor contract, portals focus target, IME guard, strict mode cleanup.
- ESM build, bundled declarations, package validation, tarball consumer check.

### Chưa triển khai (cố ý)

- Fill handle/autofill.
- Clipboard HTML/rich text/Excel formats (chỉ TSV `text/plain`).
- Sorting/filtering/pagination/aggregation/formula engine.
- Built-in virtualizer.
- Multi-range selection (chỉ một range).
- Persistent/collaborative/time-travel history; resize history.
- Vue/Svelte adapter thực sự.
- Floating editor layer (ADR-0006 vẫn mở).
- Capability “disabled” đầy đủ với `aria-disabled` (hiện có read-only/`aria-readonly`,
  không invent disabled state).
- Pointer drag auto-scroll.
- Hydration verification (SSR thì đã kiểm).
- TanStack Table adapter (ADR-0007 deferred).

---

## 11. Bản đồ repository

```text
data-grid/
├── apps/playground-react/          # Vite + React playground, demo & benchmark
├── packages/
│   ├── core/                       # engine private, source-only
│   ├── react/                      # adapter công khai
│   ├── vue/                        # skeleton
│   └── svelte/                     # skeleton
├── e2e/                            # Playwright Chromium E2E
├── benchmarks/                     # Core benchmark + React browser benchmark
├── scripts/                        # validate-package.ts, clean.ts
├── docs/ai-context/                # bộ tài liệu này
├── .agent/                         # skill/instructions cho AI coding agent
├── .changeset/                     # changesets
├── .github/workflows/ci.yml        # CI validation-only
├── AGENTS.md / CLAUDE.md           # entry point cho agent
├── README.md / README_VI.md / README_CN.md
├── RELEASE_READINESS.md
└── SIMPLE_API_DESIGN.md            # thiết kế chi tiết Simple API (1953 dòng)
```

### File quan trọng

| File                                                    | Nội dung                                                              |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| `packages/core/src/types.ts`                            | Toàn bộ contract: options, state, editing, clipboard, history, sizing |
| `packages/core/src/store.ts`                            | `createGridStore` — “trái tim” của engine (~3.950 dòng)               |
| `packages/core/src/editing.ts`                          | Chuyển trạng thái session bất biến, `Object.is`                       |
| `packages/core/src/keyboard.ts`                         | Chuẩn hoá input, intent, command resolution                           |
| `packages/core/src/clipboard.ts`                        | TSV codec, quoting, giới hạn                                          |
| `packages/core/src/sizing.ts`                           | Defaults, constraints, resize session types                           |
| `packages/core/src/headers.ts`                          | A/B/C label, header config                                            |
| `packages/react/src/create-data-grid.ts`                | Wrapper `DataGrid` quanh một Core store                               |
| `packages/react/src/types.ts`                           | Toàn bộ public types của adapter                                      |
| `packages/react/src/hooks.ts`                           | `useSyncExternalStore`, cell snapshot, ARIA cell props                |
| `packages/react/src/data-grid-editor.tsx`               | Editor slot + focus target + a11y                                     |
| `packages/react/src/focus-manager.ts`                   | Registry theo ID, pending focus, timeout, fallback                    |
| `packages/react/src/keyboard.ts`                        | DOM → Core keyboard bridge, history shortcut                          |
| `packages/react/src/range-selection.ts`                 | Pointer drag/activation, window listeners tạm thời                    |
| `packages/react/src/clipboard.ts`                       | ClipboardEvents + typed cache                                         |
| `packages/react/src/context-menu.ts`                    | Headless context menu + built-in actions                              |
| `packages/react/src/simple-data-grid.tsx`               | Managed `<DataGrid>` (Simple API)                                     |
| `packages/react/src/simple-columns.ts`                  | Chuẩn hoá column, editor mặc định, validation                         |
| `packages/react/src/simple-features.ts`                 | Mapping feature flags → capability/history                            |
| `packages/react/src/components.tsx`                     | Components API (`Grid`, `GridCell`…)                                  |
| `apps/playground-react/src/app/features/advanced-grid/` | Demo “featured”, app-owned sort/filter/frozen/context menu            |
| `apps/playground-react/src/examples/excel/`             | Demo bảng tính Excel-style                                            |
| `e2e/*.spec.ts`                                         | 57 test browser                                                       |

---

## 12. Hai API React: Advanced vs Simple

### Advanced API (nền tảng, full control)

```tsx
const grid = createDataGrid({ rows, columns, getRowId: (row) => row.id });

function Cell({ row, column }) {
  const { cellProps } = useDataGridCell(grid, { rowId: row.id, columnId: column.id });
  return <td {...cellProps}>{String(column.getValue(row))}</td>;
}

function PeopleGrid() {
  const onKeyDown = useDataGridKeyboard(grid);
  const { gridProps } = useDataGridContainer(grid, { rowCount, columnCount });
  return (
    <table {...gridProps} onKeyDown={onKeyDown}>
      {/* markup tự viết */}
    </table>
  );
}
```

- Tạo instance **một lần** ngoài render (module scope hoặc long-lived container).
- Không provider/context.
- Ứng dụng tự render mọi thứ; có thể ghép nhiều hook (keyboard, pointer, clipboard, history,
  sizing, announcements, frozen layout).
- Có thể dùng Components API (`<Grid>`, `<GridCell>`, `<GridEditor>`…) để giảm boilerplate.

### Simple API (managed `<DataGrid>`)

```tsx
<DataGrid
  rows={users}
  columns={columns} // accessorKey/getValue + type + editable
  getRowId={(row) => row.id}
  features={{ selection: "range", clipboard: true, history: true, columnResizing: true }}
  onCellChange={saveCell}
  onCellsChange={saveBatch}
  onGridReady={(grid) => {
    /* cùng instance type với Advanced */
  }}
/>;
```

- Tự tạo instance, tự render `<table>`, header, row header, editor mặc định, resize handle.
- Feature flags declarative; capability-backed feature đổi sau mount sẽ **recreate instance**
  (chỉ khi không có edit đang mở).
- Rows vẫn là controlled; `onCellChange` cho một edit, `onCellsChange` cho batch atomic.
- Không có virtualizer, không có toolbar/context-menu UI; vẫn dùng được instance qua
  `onGridReady` để gọi hook Advanced.

### Khi nào chọn gì?

| Chọn Simple khi                                                       | Chọn Advanced khi                                                          |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Muốn nhanh, cột kiểu text/number/select/date/boolean, editor mặc định | Cần tự quyết định cấu trúc row/cell, virtual window, toolbar, context menu |
| Dữ liệu vừa/nhỏ, render toàn bộ rows                                  | Dữ liệu lớn, app-owned virtualization                                      |
| Chấp nhận recreation khi đổi capability                               | Cần kiểm soát policy/capability trực tiếp, ổn định instance tuyệt đối      |
| Cần `onGridReady` để escape hatch                                     | Cần can thiệp sâu vào focus/editor/scroll                                  |

---

## 13. Các luồng tiêu biểu

### 13.1 Sửa một ô (Advanced)

1. Người dùng nhấn Enter/F2/click (tùy activation mode) → `grid.beginEdit(cell)`.
2. Core tạo session, set active+selected = cell, lấy `initialValue` qua `column.getValue`.
3. Editor mount trong `DataGridEditor` (chỉ ô đang edit), gọi `registerFocusTarget`.
4. Mỗi keystroke → `setValue` → `grid.updateDraft(sessionId, value)`.
5. `commit()` → validate → commit callback → result.
6. Nếu committed: ứng dụng cập nhật rows; session đóng; adapter request focus lại cell.
7. Nếu validation fail: session giữ draft, editor hiển thị `error` + `aria-invalid`.
8. Nếu cancel/Escape: draft bị bỏ, không có change.

### 13.2 Paste TSV

1. `paste` event (hoặc `grid.pasteText(text)`) → parse TSV.
2. Core `planPaste(data, target)` xác định hình chữ nhật, target top-left, bỏ các giá trị không đổi,
   kiểm tra capability/editability, chạy codec parse.
3. Adapter/Core chạy `validateCellChange` cho từng cell (nếu có).
4. `applyPaste(plan)` gọi **một** `commitCellChanges` batch.
5. Thành công: version tăng, chỉ các ô đổi được notify; một history operation `paste`.
6. Thất bại: không ghi một phần; lỗi trả về rõ (`validation-failed`, `codec-failed`, …).

### 13.3 Undo

1. `grid.undo()` (hoặc Ctrl/Cmd+Z qua keyboard bridge).
2. Core lấy operation trên cùng, conflict-check giá trị hiện tại với `value` đã lưu.
3. Nếu khớp: tạo inverse changes, gọi `commitCellChanges`, chỉ pop/push stack **sau khi** thành công.
4. `touchDataCells` tăng version các ô liên quan, notify đúng các ô đó.
5. Không revalidate; nếu dữ liệu đã đổi bên ngoài → `conflict`, không ghi đè.

### 13.4 Sort/filter (ứng dụng tự làm)

1. Ứng dụng tính `visibleRows` mới (filter/sort).
2. Gọi `grid.updateView({ rows: visibleRows })`.
3. Core validate ID, giữ selection nếu còn, clamp nếu ô active bị remove, collapse range nếu endpoint
   mất, giữ editing session nếu cell còn, version các ô có giá trị đổi.
4. React render lại theo `useDataGridView` / rows mới.

### 13.5 Virtualized focus

1. Arrow key → Core đổi active cell → adapter `requestFocus(cell, "navigation")`.
2. Cell chưa mount → focus manager gọi `scrollToCell({ cell, reason })` (nếu có).
3. Khi cell mount và register, pending focus (latest-request-wins) focus element nếu vẫn là active.
4. Quá `focusTimeoutMs` (mặc định 1000ms) → resolve false; active state **không** rollback.
5. Nếu ô đang edit bị unmount → session/draft vẫn sống; remount editor khôi phục focus.

---

## 14. Non-goals (tuyên bố rõ để AI không bịa)

Thư viện **không** làm và không nên được mô tả là có:

- Render bảng mặc định ở Advanced API, CSS/theme, icon, toolbar.
- Sorting/filtering/pagination/grouping/aggregation/formula.
- Virtualizer/measurement engine; chỉ có contract `scrollToCell`.
- Ghi dữ liệu ứng dụng; mọi write đi qua callback của app.
- System clipboard trong Core; React chỉ dùng ClipboardEvents, context menu dùng
  `navigator.clipboard`.
- Commit on blur/unmount; auto-save; optimistic data mutation.
- HTML/Excel clipboard, fill handle, multi-range.
- History bền vững/cộng tác/time-travel.
- `aria-activedescendant`; grid dùng real focus + roving tabindex.
- Tự sinh label/count/disabled state; ứng dụng cung cấp.
- Vue/Svelte adapter hoạt động.

---

## 15. Thuật ngữ

| Thuật ngữ            | Nghĩa trong dự án                                              |
| -------------------- | -------------------------------------------------------------- |
| **Headless**         | Không render UI/CSS; chỉ state + props + hành vi               |
| **Cell identity**    | `{ rowId, columnId }`, không dùng index                        |
| **Active cell**      | Ô có focus logic, tab stop duy nhất                            |
| **Selected cell**    | Ô selected/focus của range                                     |
| **Range**            | Vùng chữ nhật giữa `anchor` và `focus`                         |
| **Draft**            | Giá trị tạm trong editing session, chưa ghi vào row            |
| **Session**          | Một phiên edit duy nhất, có id/revision/status                 |
| **Plan**             | Mô tả cut/paste đã validate, có id/version/changes             |
| **Codec**            | Cặp `serialize`/`parse` theo cột cho clipboard                 |
| **Capability**       | Quyền tương tác: editable/selectable/rangeSelectable/clipboard |
| **Data version**     | Số version riêng của từng ô, dùng để rerender đúng ô           |
| **View**             | Cặp rows/columns hiện tại; thay bằng `updateView`              |
| **Navigation order** | Thứ tự rowIds/columnIds hiện tại, nguồn cho di chuyển/range    |
| **Roving tabindex**  | Chỉ ô active có `tabIndex=0`, còn lại `-1`                     |
| **Batch**            | Một lần ghi nhiều cell qua `commitCellChanges`, atomic         |
| **Adapter**          | Lớp framework (React) chuyển DOM event ↔ Core command          |
| **Simple API**       | `<DataGrid>` managed, tự render bảng và editor mặc định        |
| **Advanced API**     | `createDataGrid` + hooks/components, app tự render             |
| **Operation**        | Một entry history (edit/paste/cut/clear)                       |

---

## 16. Đọc tiếp

- Chi tiết engine: [`02-kien-truc-core.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/02-kien-truc-core.md)
- Chi tiết React adapter + API: [`03-react-adapter.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/03-react-adapter.md)
- Kiểm thử/release/roadmap/FAQ: [`04-van-hanh-va-release.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/04-van-hanh-va-release.md)
- Bản rút gọn cho system prompt: [`chatgpt-context-pack.vi.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/chatgpt-context-pack.vi.md)
