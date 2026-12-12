# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid ບັງຄັບໃຊ້ກະແສການເພິ່ງພາແບບທາງດຽວຢ່າງເຂັ້ມງວດ (`core → dom → adapters`):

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

| ແພັກເກດ | ເສັ້ນທາງ | ການເບິ່ງເຫັນ | ບົດບາດ ແລະ ການສ້າງ |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | ເອັນຈິນ TypeScript ບໍລິສຸດໃນ 18 ໂຟນເດີໂດເມນທີ່ສົ່ງອອກຜ່ານ subpath (`tsc -p tsconfig.build.json`, `"sideEffects": false`). |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | DOM runtime ທີ່ບໍ່ຂຶ້ນກັບ framework (`clipboard`, `diagnostics`, `fill`, `grid`, `interaction`, `keyboard`, `selection`, `server`, `shared`, `sizing`, `state`, `tanstack`, `types`) + ຊຸດທົດສອບຄວາມສອດຄ່ອງຮ່ວມກັນຂອງ adapter (`packages/dom/tests/conformance`). |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | ສາທາລະນະ (`1.0.0-beta.1`) | React adapter ຫຼັກ. `core` ແລະ `dom` ເປັນ `devDependencies` ທີ່ຖືກ vendor ເຂົ້າໄປໃນ `dist/vendor/{core,dom}` ຕອນແພັກ. |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | ເບິ່ງພາກທີ 6 | Adapter ພີ່ນ້ອງທີ່ໃຊ້ `dom` ຮ່ວມກັນ ແລະ ຜ່ານ `packages/dom/tests/conformance`. |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` ວິເຄາະຂອບ `import`/`export` ແບບຄົງທີ່ ແລະ ໄດນາມິກໃນ `packages/core/src` ແລະ `packages/react/src` ແລ້ວອອກດ້ວຍລະຫັດບໍ່ແມ່ນສູນເມື່ອພົບການເພິ່ງພາຂ້າມໂຟນເດີທີ່ບໍ່ໄດ້ຮັບອະນຸຍາດ:

- **Core (`packages/core/src/*`)**:
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`, `headers` → `["foundation", "view"]`
  - `sizing`, `selection` → `["foundation", "view", "store"]`
  - `editing`, `modules` → `["foundation", "view", "store", "selection"]` (ໝາຍເຫດ: `modules` ລະເວັ້ນ `selection`, ໃຊ້ `["foundation", "view", "store", "editing"]`)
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
  - ໂຟນເດີໂດເມນ (`a11y`, `headers`, `sizing`, `selection`, `editing`, `history`, `announcements`) → `["types", "shared", "state"]`
  - ໂຟນເດີປະສົມ (`keyboard`, `clipboard`, `frozen-layout`, `server`, `layout`, `data-export`) → `lowerLayers` + `domainFolders`; `context-menu` ອະນຸຍາດ `"clipboard"`, `"history"` ເພີ່ມເຕີມ.
  - `grid` → ທຸກໂຟນເດີຂ້າງເທິງ; `components/base` → ທຸກໂຟນເດີ + `"grid"`; `components/prebuilt` → ທຸກໂຟນເດີ + `"grid"` + `"components/base"`.
  - ໂມດູນການຈັດຕັ້ງປະຕິບັດຕ້ອງ import ໂມດູນໂດຍກົງ, **ຫ້າມ** import root barrel (`packages/react/src/index.ts`).

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

ບັງຄັບໃຊ້ **ກົດ X36**: ສະແກນໄຟລ໌ທັງໝົດໃນ repository (ຍົກເວັ້ນ `node_modules`, `dist`, `build`, `coverage`, `artifacts`, `.next`, `.svelte-kit`, `README*`, `CHANGELOG*`, lockfiles, ແລະ markdown ໃນ `plans/docs/_plans`) ພ້ອມຕິດຕາມ symlink. ລົ້ມເຫຼວຖ້າພົບ `@zealakit/<other-component>` ຫຼື ເສັ້ນທາງພີ່ນ້ອງສຳພັດ (`../<other-component>`) ສຳລັບ `overlay`, `disclosure`, `omniselect`, `chrono`, `notice`, `pattern-input`, `treeview`, ຫຼື `quill`. ໃຊ້ຮ່ວມກັນໄດ້ສະເພາະ `@zealakit/ui-engine` ເທົ່ານັ້ນ.

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine` (`^1.0.0-beta.1`) ຖືກໃຊ້ສະເພາະສຳລັບການປະສານງານລະດັບໜ້າເທົ່ານັ້ນ, ບໍ່ເຄີຍໃຊ້ສຳລັບການຈັດຮູບແບບພາບ:

| ອົງປະກອບພື້ນຖານ | ຈຸດເອີ້ນ React | ຈຸດເອີ້ນ Adapter ພີ່ນ້ອງ | ພຶດຕິກຳ ແລະ ສັນຍາ |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts), [`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`, `svelte/src/readers-extra.ts`, `vanilla/src/attach.ts` | ສົ່ງຂໍ້ຄວາມຕາຕະລາງ/ຕົວແບ່ງໜ້າທີ່ຈັດຮູບແບບແລ້ວ (`active-cell`, `range`, `edit-start`, `edit-end`, `edit-validation-failed`, `clipboard`, `clear`, `history`) ໄປຍັງ live region ທົ່ວໜ້າຂອງເອັນຈິນ. `useDataGridAnnouncements` ສົ່ງຄືນສະເພາະ `{ announce }` (ບໍ່ render ອົງປະກອບ region). |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx), [`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`, `svelte/src/components/DataGridEditor.svelte`, `vanilla/src/attach.ts` | ລົງທະບຽນ `DataGridEditor` ແລະ `PrebuiltContextMenu` ທີ່ເຄື່ອນໄຫວຢູ່ໃນ stack ຊັ້ນຂອງເອັນຈິນ ເພື່ອໃຫ້ `Escape` ປິດ overlay ຊັ້ນເທິງສຸດ (ເຊັ່ນ dropdown) ກ່ອນຍົກເລີກການແກ້ໄຂ ຫຼື ປິດກ່ອງໂຕ້ຕອບທີ່ຫຸ້ມຢູ່. ຕົວແກ້ໄຂແບບກຳນົດເອງເອີ້ນ `preventDefault()` ເພື່ອຮັກສາ `Escape`. |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **ຈຸດເຂົ້າດຽວ**: `package.json` ກຳນົດ `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` (`scripts/validate-package.ts` ປະຕິເສດການສົ່ງອອກ subpath ຫຼື wildcard `export * from` ໃດໆ).
- **ສາມຊັ້ນແບບກ້າວໜ້າ**:
  1. **Hooks ແລະ ຟັງຊັນ**: `createDataGrid`, hooks ສະຖານະ/ການສະໝັກ (`useDataGridState`, `useDataGridView`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection`, `useDataGridEditing`, `useDataGridCell`, `useDataGridRowIds`, `useDataGridColumnIds`, `useDataGridModule`), hooks ການໂຕ້ຕອບ (`useDataGridKeyboard`, `useDataGridClipboard`, `useDataGridHistory`, `useDataGridEditInteraction`, `useDataGridEditorFocusTarget`, `useDataGridEditorKeyboard`, `useDataGridContextMenu`, `useDataGridAnnouncements`), ການກຳນົດຂະໜາດ/ໂຄງຮ່າງ/virtualization (`useDataGridSizing`, `useDataGridColumnResize`, `useDataGridRowResize`, `useDataGridFrozenLayout`, `useDataGridVirtualizer`, `useDataGridAutoScroll`, `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`), ໂມດູນແຖວ/ຄໍລຳ (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, ພ້ອມ hooks, ຕົວຊ່ວຍ prop, predicates, `flattenSubRows`), ການຕື່ມຂໍ້ມູນ (`getDataGridFillHandleProps`, `useDataGridFillPreview`, `useDataGridCellError`), ເຊີບເວີ (`useDataGridLoading`, `useDataGridPendingWrites`), ການບັນທຶກ/ສົ່ງອອກ (`getDataGridLayoutState`, `setDataGridLayoutState`, `useDataGridLayoutState`, `exportDataGridCsv`, `exportDataGridCsvChunks`, `importDataGridCsv`, `getDataGridExportMatrix`, `getDataGridPrintModel`, `printDataGrid`, `printModelToHtml`, `useDataGridExport`, `downloadText`), `fromTanStackTable`, ຕົວກວດສອບຜົນ (`isDataGridSuccess`, `isDataGridError`, `isDataGridNoop`), ແລະ ຊຸດຂໍ້ຄວາມ Prebuilt (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`).
  2. **ອົງປະກອບພື້ນຖານ (Base Components)**: `Grid`, `GridHeader`, `GridHeaderRow`, `GridColumnHeader`, `GridSelectableColumnHeader`, `GridCornerHeader`, `GridBody`, `GridRow`, `GridRowHeader`, `GridCell`, `GridColumnResizeHandle`, `GridRowResizeHandle`, `GridEditor`, `DataGridEditor`.
  3. **ອົງປະກອບສຳເລັດຮູບ (Prebuilt Components)**: `DataGrid` (ສົ່ງອອກທັງຄ່າ component ແລະ ປະເພດອິນສແຕນ `DataGrid<TRow, TRowId, TColumnId>`).

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid` ([`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx), [`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)) ຮັບຮູບແບບ prop ສອງຢ່າງທີ່ແຍກອອກຈາກກັນຢ່າງເດັດຂາດ:
- **ໂໝດຖືກຈັດການ (`DataGridProps`)**: ຕ້ອງການ `rows`, `columns`, `getRowId`. ຮັບ `features`, ຊື່ແທນລະດັບເທິງສຸດ (`editable`, `clipboard`, `history`), `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editingBehavior`, `contextMenu`, `frozenLayout`, `rowProps`, `getRowHeader`, `onGridReady`, `emptyState`, `messages`.
- **ໂໝດອິນສແຕນພາຍນອກ (`DataGridExternalProps`)**: ຮັບ `instance` (`DataGrid<TRow, TRowId, string>`) ແລະ `DataGridExternalFeatures` ສຳລັບການສະແດງຜົນເທົ່ານັ້ນ (`columnResizing`, `rowResizing`, `rowHeaders`, `filtering`, `grouping`, `columns`, `rowSelection`, `rowDetail`, `pinnedRows`, `rowOperations`, `fillHandle`, `virtualization`, `export`). ການປະສົມ `instance` ກັບ prop ທີ່ຖືກຈັດການໃດໆ (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) ຈະໂຍນຂໍ້ຜິດພາດແບບ synchronous ຕອນ render.

**ພື້ນຜິວການປັບແຕ່ງ**:
- **ຄໍລຳ (`DataGridColumnDef` ໃນ [`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts))**: `type` (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), `accessorKey` ຫຼື `getValue`, `formatValue`, ຕົວ render ເຊລແບບກຳນົດເອງ, `editable` (boolean ຫຼື predicate), `validate`, `clipboardCodec`, `sort`, `filter`, `aggregate`, `fillSeries`, `hideable`, `reorderable`, `flex`.
- **ຕົວແກ້ໄຂ**: `column.component` ຮັບ `DataGridColumnEditorProps` (`value`, `initialValue`, `setValue`, `commit`, `cancel`, `registerFocusTarget`, `a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`).
- **ຂອບ ແລະ ເມນູ**: `rowProps`, `getRowHeader`, `emptyState`, `contextMenu.render`, `messages` (`Partial<DataGridMessages>`).
- **ໂມດູນ**: ແບບປະກາດຜ່ານ `features` ໃນ Prebuilt ຫຼື ແບບສັ່ງການຜ່ານ `createDataGrid({ modules: [...] })` / `useDataGridModule` ໃນໂໝດ Hooks/Base (`GridModule` ຮັບ `ModuleKernel` ທີ່ຖືກຈຳກັດ).

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core ໂຍນ `GridError` (ຫຼື `GridRangeError` ສຳລັບການລະເມີດຕົວເລກ/ຂໍ້ຈຳກັດ) ດ້ວຍລະຫັດທີ່ໝັ້ນຄົງ; ID ແຖວ/ຄໍລຳຢູ່ໃນ `error.details`, ບໍ່ເຄີຍຢູ່ໃນ `error.message`:

| ລະຫັດ | ຄວາມໝາຍ | ຈຸດໂຍນຫຼັກ |
| --- | --- | --- |
| `DG0001` | ID ແຖວຊ້ຳກັນ | `store/kernel.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0002` | ID ຄໍລຳຊ້ຳກັນ | `store/kernel.ts`, `grid/update-view.ts` |
| `DG0003` | Store ຖືກທຳລາຍແລ້ວ | `store/kernel.ts` |
| `DG0004` | ຄຳສັ່ງຖືກອອກລະຫວ່າງຮອບການແຈ້ງເຕືອນ | `editing/create-editing.ts`, `selection/create-selection.ts`, `grid/runtime-config.ts`, `grid/update-view.ts`, `modules/row-pipeline.ts` |
| `DG0005` | ການປ່ຽນແປງການເລືອກຂະນະທີ່ມີເຊສຊັນແກ້ໄຂເປີດຢູ່ | `selection/create-selection.ts` |
| `DG0006` | ທີ່ຢູ່ເຊລບໍ່ມີຢູ່ | `view/cell-model.ts` |
| `DG0007` | ບໍ່ຮູ້ຈັກ ID ແຖວ/ຄໍລຳ/ຫົວຂໍ້ | `sizing/create-sizing.ts`, `selection/create-selection.ts` |
| `DG0008` | ຂະໜາດ ຫຼື ຂໍ້ຈຳກັດຂະໜາດບໍ່ຖືກຕ້ອງ | `sizing/constraints.ts`, `sizing/context.ts` |
| `DG0009` | ການຕັ້ງຄ່າຫົວຂໍ້ບໍ່ຖືກຕ້ອງ | `headers/header-config.ts` |
| `DG0010` | ຊື່ໂມດູນຊ້ຳກັນ | `modules/create-modules.ts` |
| `DG0011` | ມີສອງຂັ້ນຕອນ view ປະເພດດຽວກັນ (`filter \| sort \| group \| paginate`) | `modules/view-pipeline.ts` |
| `DG0012` | ລຳດັບ patch ແຖວບໍ່ຖືກຕ້ອງ | `view/row-patch.ts` |

ຜົນລັບຂອງຄຳສັ່ງສົ່ງຄືນອອບເຈັກສະຖານະທີ່ຈຳແນກໄດ້ແທນທີ່ຈະໂຍນຂໍ້ຜິດພາດສຳລັບການປະຕິເສດທີ່ຄາດໄວ້: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`, `disabled`, `not-configured`, `invalid-*`, `in-progress`, `stale`, `not-editable`, `too-large`, `reorder-blocked-by-sort`.

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **ເອກະລັກທາງຕັກກະ**: ເຊລຖືກກຳນົດຄີໂດຍ `{ rowId, columnId }`. `getRowId` ຕ້ອງກຳນົດຄ່າໄດ້ແນ່ນອນຕໍ່ອອບເຈັກແຖວ ເພື່ອໃຫ້ `updateView({ rows })` ແລະ `patchRows` ສາມາດໃຊ້ເສັ້ນທາງໄວ `O(replaced rows)` ເມື່ອຄວາມຍາວ, ID ແລະ ລຳດັບກົງກັນ.
- **ຕົວນັບເວີຊັນສອງຕົວ**: `GridState.version` ເພີ່ມຂຶ້ນເມື່ອມີການປ່ຽນແປງ snapshot ສະຖານະໃດໆ; `GridState.dataVersion` ເພີ່ມຂຶ້ນສະເພາະເມື່ອມີການປ່ຽນແປງ view/ຂໍ້ມູນ (ບໍ່ເຄີຍເພີ່ມເມື່ອປ່ຽນການເລືອກຢ່າງດຽວ), ປ້ອງກັນບໍ່ໃຫ້ການປ່ຽນການເລືອກເຮັດໃຫ້ແຜນ clipboard/fill ໝົດອາຍຸ.
- **ການສະໝັກລາຍເຊລ & ຄວາມຕ່າງຂອງຊ່ວງ**: `useDataGridCell` ສະໝັກຜ່ານ `subscribeCell`; ການອັບເດດຊ່ວງຄຳນວນ diff ທຸງບິດ (`inRange`, `isAnchor`, `edges`) ໃນ `O(min(observed, changed region))` ໂດຍໃຊ້ການລຶບລ້າງຂໍ້ມູນຊ້ຳແບບເສັ້ນຊື່ທີ່ຮັກສາລຳດັບ.
- **ການແຍກຕົວຟັງ & ການເຂົ້າຊ້ຳ**: ຕົວຟັງເຮັດວຽກແບບແຍກສ່ວນ (`onListenerError`, ຫຼື `AggregateError` ຖ້າຫຼາຍຕົວໂຍນຂໍ້ຜິດພາດ). ຄຳສັ່ງເລືອກທີ່ເຂົ້າຊ້ຳຈະຖືກລະບາຍໃນຮອບການແຈ້ງເຕືອນດຽວກັນ; ຄຳສັ່ງຊ່ວງ, ການແກ້ໄຂ, view ແລະ ຄວາມສາມາດຈະໂຍນ `DG0004` ຖ້າຖືກເອີ້ນລະຫວ່າງການແຈ້ງເຕືອນ.

### 3.2 Editing Lifecycle & Focus Restoration

- **ເຄື່ອງຈັກສະຖານະ**: `editing → validating → committing → closed` (`commit-failed` ຮັກສາເຊສຊັນ ແລະ ຮ່າງໄວ້ເປີດຢູ່). ຮ່າງໃຊ້ຄວາມເທົ່າທຽມ `Object.is` ແລະ ບໍ່ເຄີຍປ່ຽນແປງແຖວຕົ້ນສະບັບ.
- **ຄວາມປອດໄພແບບ Asynchronous**: ຕົວກວດສອບ ແລະ ຕົວຈັດການ commit ຮັບ `{ signal: AbortSignal }`, ຖືກຍົກເລີກເມື່ອ dispose, ຮ່າງຖືກແທນທີ່, ຈົບເຊສຊັນ ຫຼື ຂໍ້ມູນປ່ຽນແປງລະຫວ່າງການວາງ. ຜົນລັບ async ທີ່ລ້າສະໄໝຈະຖືກຖິ້ມໂດຍການກວດສອບ ID ເຊສຊັນ ແລະ ລຸ້ນຂອງຮ່າງ.
- **ການຈັດການໂຟກັສ**: `DataGridEditor` mount ສະເພາະສຳລັບເຊລທີ່ກຳລັງແກ້ໄຂຢູ່. ຕົວແກ້ໄຂລົງທະບຽນ input ຜ່ານ `registerFocusTarget`; ການ unmount/remount ຈາກ virtualization ຮັກສາເຊສຊັນ Core ແລະ ໂຟກັສຄືນແບບ synchronous ເມື່ອ remount, ໃນຂະນະທີ່ການ unmount ແທ້ຈິງຈະກັບໄປຫາ container ຂອງຕາຕະລາງຜ່ານ microtask ສະເພາະເມື່ອໂຟກັສຕົກໄປທີ່ `document.body`. ບໍ່ມີກົນໄກ commit-on-blur ຫຼື commit-on-unmount.

### 3.3 Row-Model, Column & Row Pipelines

- **ລຳດັບຂັ້ນຕອນ**: ໂມດູນລົງທະບຽນ hook `ViewStage` ທີ່ດຳເນີນການຕາມລຳດັບມາດຕະຖານ: `filter → sort → group → paginate`, ຕາມດ້ວຍຂັ້ນຕອນ `pin` ຂອງໂມດູນ `rows`. ການຈື່ຈຳຂັ້ນຕອນຕິດຕາມເອກະລັກອິນພຸດ, ເວີຊັນໂມເດວ ແລະ ຄໍລຳທີ່ອ່ານ (ການແກ້ໄຂຄໍລຳທີ່ບໍ່ໄດ້ຈັດລຽງຈະບໍ່ຈັດລຽງໃໝ່).
- **ການປັກໝຸດຂະນະແກ້ໄຂ**: ດ້ວຍ `rowModel.deferReorderWhileEditing` (ຄ່າເລີ່ມຕົ້ນ `true`), ແຖວທີ່ກຳລັງແກ້ໄຂຈະຖືກປັກໝຸດໄວ້ທີ່ຕຳແໜ່ງສະແດງຜົນຈົນກວ່າການແກ້ໄຂຈະປິດລົງ. `rowModel.selectionOnHide` ມີຄ່າເລີ່ມຕົ້ນເປັນ `"clamp"` (ຫຼື `"clear"`).
- **ການຍົກເວັ້ນເຊິ່ງກັນແລະກັນລະຫວ່າງ Grouping ແລະ Tree**: ທັງ `grouping` ແລະ `tree` ລົງທະບຽນຂັ້ນຕອນ `group`; ການຕິດຕັ້ງທັງສອງຈະໂຍນ `DG0011`. `grouping` ສ້າງ `GroupRowId` ທີ່ເກັບພາຍໃນ (`{ kind, path }`) ເຊິ່ງບໍ່ສາມາດແກ້ໄຂໄດ້, ຖືກຂ້າມເມື່ອຕັດ/ວາງ ແລະ ບໍ່ເຄີຍຖືກສົ່ງໄປຫາ callback ແຖວຂອງແອັບພລິເຄຊັນ.
- **ໂຄງຮ່າງຄໍລຳ (ໂມດູນ `columns`)**: ເປັນເຈົ້າຂອງ `{ order, hidden, pinned: { left, right } }`, ຫົວຂໍ້ `groups` ແລະ ການແຈກຢາຍຄວາມກວ້າງ `flex` ຜ່ານ `setContainerWidth`. ການຈັດລຽງຄໍລຳໃໝ່ຈະສ້າງ view ຄືນໃໝ່ຄັ້ງດຽວ (`subscribeView`) ໂດຍບໍ່ເອີ້ນຜູ້ສະໝັກເຊລ.
- **ຄຸນສົມບັດແຖວ (ໂມດູນ `rows`)**: ການເລືອກແຖວດ້ວຍກ່ອງໝາຍຕິກໃຊ້ `{ mode: "include" | "exclude", ids }` (ເລືອກທັງໝົດ O(1)), ແຍກຈາກຊ່ວງເຊລ; ແຜງ `detail` ຖືກຍົກເວັ້ນຈາກລຳດັບການນຳທາງ; `insertRows`/`deleteRows`/`duplicateRows`/`moveRows` ວາງແຜນການດຳເນີນການສຳລັບ `commitRowChanges` ແລະ ຮັກສາ stack `undoRows`/`redoRows` ທີ່ກວດສອບຂໍ້ຂັດແຍ່ງແຍກຕ່າງຫາກ (ການຈັດລຽງໃໝ່ຖືກບລັອກຂະນະຈັດລຽງຢູ່ ເວັ້ນເສຍແຕ່ເປີດ `allowReorderWhileSorted`).

### 3.4 Clipboard, Fill & History

- **Clipboard**: Payload ພາຍໃນຕິດແທັກເຊລ `{ kind: "value" | "empty" }`; ຮອງຮັບ TSV (`strict` / `lenient`) ແລະ HTML `<table>` ທີ່ບໍ່ຂຶ້ນກັບ DOM (`parseClipboardHtml` / `serializeClipboardHtml` ພ້ອມ `x:num`/`x:bool` ຂອງ Excel ແລະ `data-sheets-value` ຂອງ Sheets). `formulaGuard` (`"off" | "prefix-quote" | "strip"`, ຄ່າເລີ່ມຕົ້ນ Prebuilt `"prefix-quote"`) ປົກປ້ອງຂໍ້ຄວາມສະຕຣິງທີ່ສຳເນົາ. ການດຳເນີນການທີ່ເກີນ `maxCells` (ຄ່າເລີ່ມຕົ້ນ `100,000`) ລົ້ມເຫຼວທັນທີດ້ວຍ `too-large`; ການກວດສອບລາຍເຊລຕອນວາງມີຄ່າເລີ່ມຕົ້ນ `pasteValidationConcurrency = 16`.
- **ການຂຽນເປັນກຸ່ມ (ໂດເມນ `fill`)**: `transaction`, `fill` ແລະ `replace` ໃຊ້ລັອກການຂຽນດຽວກັນ, ທໍ່ກວດສອບດຽວກັນ ແລະ ການດຳເນີນການປະຫວັດດຽວ. ການຂຽນທີ່ລົ້ມເຫຼວບັນທຶກຂໍ້ຜິດພາດລາຍເຊລທີ່ອ່ານໄດ້ຜ່ານ `getCellError` / `useDataGridCellError`.
- **ປະຫວັດ (History)**: ເກັບຄ່າຕ່າງກ່ອນ/ຫຼັງຂອງເຊລທີ່ໄດ້ຮັບຜົນກະທົບ (ຂີດຈຳກັດເລີ່ມຕົ້ນ `100`), ກວດສອບຂໍ້ຂັດແຍ່ງຂອງຄ່າປັດຈຸບັນກ່ອນນຳໃຊ້ຊຸດ `commitCellChanges` ປີ້ນກັບ, ບໍ່ກວດສອບຊ້ຳເມື່ອ undo/redo ແລະ ຍ້າຍ stack ສະເພາະຫຼັງຈາກ commit ສຳເລັດແລ້ວ. Prebuilt ເປີດໃຊ້ `recordCommittedValues: true`.

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **ອັບເດດໄດ້ໃນ Runtime (ບໍ່ສ້າງໃໝ່)**: `selection`, `editing`, `clipboard.{copy,cut,paste}` ອັບເດດຜ່ານ `grid.setCapabilities(...)`; `columnResizing`, `rowResizing`, `rowHeaders`, `virtualization`, `export` ແມ່ນເພື່ອການສະແດງຜົນເທົ່ານັ້ນ.
- **ຕົວກະຕຸ້ນການສ້າງໃໝ່ (`resolvedFeatures.signature`)**: ການປ່ຽນແປງ `history` (ເປີດ/ຂີດຈຳກັດ), ການມີຢູ່ຂອງ `onCellsChange`, `formulaGuard`, `sorting`, `filtering`, `grouping`, `columns`, `rows`, `fillHandle`, `tree`, ຫຼື `pagination` ຈະກະຕຸ້ນການສ້າງອິນສແຕນໃໝ່.
- **ເລື່ອນການອັບເດດ/ສ້າງໃໝ່ຂະນະແກ້ໄຂ**: ຖ້າ `grid.getState().editing !== null`, ການອັບເດດ view (`pendingViewRef`) ແລະ ການສ້າງໃໝ່ (`pendingRecreateRef`) ຈະຖືກເລື່ອນ ແລະ ລະບາຍຜ່ານ `queueMicrotask` ທັນທີທີ່ການແກ້ໄຂປິດລົງ. ການສ້າງໃໝ່ຮັກສາ `activeCell` ແລະ `range` ໄວ້ເມື່ອຍັງໃຊ້ໄດ້.
- **ການວິນິດໄສ**: ການປ່ຽນແປງເອກະລັກອາເຣ `columns` ຕິດຕໍ່ກັນ ≥3 ຄັ້ງໃນການ render ດ້ວຍຄຳນິຍາມທີ່ຄືກັນແບບຕື້ນຈະສົ່ງຄຳເຕືອນ `columns-identity-churn` ຜ່ານ `warnOnce`.

### 3.6 Virtualization

- `useDataGridVirtualizer` ຮັກສາຕົ້ນໄມ້ Fenwick ເທິງຂະໜາດແຖວ/ຄໍລຳຂອງ Core, ລົງທະບຽນ `scrollToCell` ກັບຕົວຈັດການໂຟກັສເພື່ອກູ້ໂຟກັສນອກໜ້າຈໍ ແລະ ຈຳກັດຄວາມສູງການເລື່ອນຜ່ານ `DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`.
- Prebuilt (`PrebuiltGridView`) ເປີດໃຊ້ virtualization ແຖວໂດຍອັດຕະໂນມັດເມື່ອ `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`, `overscan = 5`, ຄວາມສູງ viewport `height = 480`), ເວັ້ນເສຍແຕ່ຖືກແທນທີ່ຢ່າງຊັດເຈນດ້ວຍ `features.virtualization: false | { overscan, height }`.

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **ແຄສບລັອກ & ການເຮັດວຽກພ້ອມກັນ**: ໂຫຼດຊ່ວງແຖວເປັນບລັອກດ້ວຍການລຶບແບບ LRU (ປັກໝຸດບລັອກຂອງແຖວທີ່ກຳລັງໃຊ້/ແກ້ໄຂເພື່ອບໍ່ໃຫ້ຖືກລຶບ). ການປ່ຽນແປງໂມເດວຈັດລຽງ/ກັ່ນຕອງຈະຍົກເລີກຄຳຮ້ອງຂໍທີ່ກຳລັງດຳເນີນ (`AbortSignal`), ລ້າງແຄສ ແລະ ຖິ້ມການຕອບກັບທີ່ລ້າສະໄໝ.
- **ແຖວຕົວແທນ (Placeholder)**: ດັດຊະນີທີ່ຍັງບໍ່ໄດ້ໂຫຼດຈະແປເປັນ ID ພາຍໃນ `{ kind: "placeholder", index }` (`grid.server.isPlaceholder(id)`). ແຖວຕົວແທນສາມາດນຳທາງໄດ້, ບໍ່ສາມາດແກ້ໄຂໄດ້, ສຳເນົາເປັນຄ່າວ່າງ, ເປີດເຜີຍ `loading`/`data-loading` ແລະ ໂອນການເລືອກເຊລທີ່ໃຊ້ງານໄປຍັງແຖວທີ່ໂຫຼດແລ້ວຢູ່ດັດຊະນີນັ້ນເມື່ອໂຫຼດສຳເລັດ.
- **ການຂຽນ & ຂໍ້ຈຳກັດເຄັ່ງຄັດ**: ຮອງຮັບຊັ້ນວາງລາຍເຊລ `"optimistic"` (ປະຫວັດບັນທຶກສະເພາະຫຼັງຈາກ promise ຂອງເຊີບເວີສຳເລັດ). **ຂໍ້ຈຳກັດ**: `search` ຄົ້ນຫາສະເພາະແຖວທີ່ໂຫຼດແລ້ວ; ການສຳເນົາສ່ວນທີ່ຍັງບໍ່ໂຫຼດໃຫ້ເຊລວ່າງ; ການວາງໃສ່ຕົວແທນລົ້ມເຫຼວ; `selectAll` ໃຊ້ໂໝດ exclude; **ຫ້າມເອີ້ນ `updateView({ columns })` ໃນໂໝດເຊີບເວີ** ເພາະມັນຈະຂຽນທັບ accessor ຂອງເຊີບເວີທີ່ຫຸ້ມໄວ້.

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **ການສ້າງ TypeScript ແບບບໍ່ລວມໄຟລ໌ (Unbundled)**: ແຕ່ລະແພັກເກດສ້າງດ້ວຍ `tsc -p tsconfig.build.json` (ປ່ຽນແທນ Rslib ຕາມ [`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md)), ສົ່ງອອກ ESM `.js` ແລະ `.d.ts` ເຂົ້າໄປໃນ `dist/`.
2. **ການ Vendor ຕອນແພັກ ([`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts))**:
   - ແຕກ tarball `pnpm pack` ຂອງ adapter ເຂົ້າໄປໃນໂຟນເດີຊົ່ວຄາວ.
   - ສຳເນົາ `packages/core/dist` → `package/dist/vendor/core` ແລະ `packages/dom/dist` → `package/dist/vendor/dom`.
   - ຂຽນຄືນຕົວລະບຸ `@zealakit/datagrid` ແລະ `@zealakit/datagrid-dom` ທີ່ຢູ່ໃນວົງຢືມທັງໝົດໃນໄຟລ໌ `.js`, `.d.ts`, ແລະ `.svelte` ໃຫ້ເປັນເສັ້ນທາງສຳພັດໄປຍັງ `dist/vendor/{core,dom}` (ໂຍນຂໍ້ຜິດພາດຖ້າຂຽນຄືນ 0 ຕົວລະບຸ ຫຼື ຍັງເຫຼືອຕົວລະບຸ template ທີ່ບໍ່ແມ່ນຄ່າຄົງທີ່).
   - ລຶບ `@zealakit/datagrid`, `@zealakit/datagrid-dom` ແລະ `devDependencies` ທັງໝົດອອກຈາກ `package.json` ທີ່ແພັກແລ້ວ, ລວມ `dependencies` runtime ຈາກ `core`/`dom` ແລະ ແພັກໃໝ່ຜ່ານ `npm pack --ignore-scripts`.

### 4.2 Quality, Budget & API Verification Gates

| Script | ແຫຼ່ງທີ່ມາ | ກົດ / ຂີດຈຳກັດທີ່ບັງຄັບໃຊ້ |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | ແລ່ນ `@microsoft/api-extractor` (`api:rollup` → `packages/react/.api/index.d.ts`) ແລະ ຕ້ອງກົງກັນທຸກ byte ກັບ [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) ທີ່ commit ໄວ້. |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts), [`scripts/size-budget.json`](../../../scripts/size-budget.json) | JS ບີບອັດ gzip ໃນ `packages/{core,dom,react}/dist`: ຄ່າພື້ນຖານ **`170,890` bytes gzip**, **ຄວາມຄາດເຄື່ອນ `0.02` (2%)**, ສູງສຸດ **`174,307` bytes**. |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | ແພັກ tarball ທີ່ vendor ແລ້ວ; ກວດສອບ `dist/vendor/{core,dom}`, ບໍ່ມີຕົວລະບຸສ່ວນຕົວໃນ `.d.ts`/`.js`, ແຍກ `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine` ເປັນ external, ມີສະເພາະ `exports["."]`, `sideEffects: false`, ແທັກ prerelease ກົງກັນ ແລະ ການໃຊ້ງານຝັ່ງຜູ້ໃຊ້ສະອາດ. |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | ແລ່ນ Vite production build ສຳລັບສະຖານະການ `A-minimal-base-components`, `B-hooks-only`, `C-prebuilt-data-grid`, ແລະ `D-mixed-api`; ຢືນຢັນວ່າຊັ້ນ/ເຄື່ອງໝາຍທີ່ບໍ່ໄດ້ໃຊ້ (`DataGrid`, `useDataGridContextMenu`, `useDataGridFrozenLayout`, `useDataGridAnnouncements`, `sorting`, ແລະອື່ນໆ) ຖືກຕັດອອກດ້ວຍ dead-code elimination. |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | ບລັອກການ import ຂ້າມໂຟນເດີທີ່ຜິດກົດໝາຍໃນ `packages/core/src` ຫຼື `packages/react/src` (ພາກທີ 1.2). |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | ການສະແກນແຍກສ່ວນຂ້າມອົງປະກອບຕາມກົດ X36 (ພາກທີ 1.3). |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | ບລັອກ `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")`, `style.cssText` ໃນ `packages/` ແລະ `examples/`. |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | ປະຕິເສດ `/Users/`, `_plans-finish`, ແລະ `_plans-init-monitor` ໃນ `src/` ແລະ `README.md` ຂອງ adapter ສາທາລະນະ. |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | ບັງຄັບຊື່ໄຟລ໌ kebab-case `.ts`/`.tsx`/`.js`/`.mjs`/`.css` (ແລະ `PascalCase.svelte` ສຳລັບ Svelte). |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | ກວດສອບ `README.md` (>50 ຕົວອັກສອນ, ບໍ່ມີ `TODO`, ກ່າວເຖິງຊື່ແພັກເກດ) ແລະ `LICENSE` ໃນ adapter ສາທາລະນະ. |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | ກວດສອບຕຳແໜ່ງ `@zealakit/ui-engine` ແລະ ຫ້າມຕົວລະບຸ `link:`/`file:` (ເບິ່ງພາກທີ 6 ສຳລັບຂໍ້ຂັດແຍ່ງ). |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | ກວດສອບການ import `@zealakit/ui-engine` ໃນຕົ້ນໄມ້ `src/` ທີ່ບັງຄັບ (ເບິ່ງພາກທີ 6 ສຳລັບຂໍ້ຂັດແຍ່ງ `dom`). |
| `pnpm test` / `test:browser` / `test:scripts` | [`package.json`](../../../package.json) ຮາກ | ຊຸດທົດສອບ unit/jsdom ຂອງ Vitest, ຊຸດທົດສອບ browser Playwright ຂອງ Vitest, ຕົວແລ່ນທົດສອບ Node ສຳລັບ `scripts/tests/*.test.ts`. |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`, `benchmarks/` | ຕາຕະລາງຄວາມເຂົ້າກັນໄດ້ React/TypeScript + benchmark Core/React. |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` ຢູ່ໃນ `"mode": "pre"` ດ້ວຍ `"tag": "beta"`.
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check` (ທົດລອງແລ່ນ `scripts/publish.ts`) → `pnpm release:beta` (`scripts/publish.ts --publish --tag beta`).
- `scripts/publish.ts` ກວດສອບວ່າເວີຊັນ prerelease `-beta.N` ກົງກັບ `.changeset/pre.json`, ສ້າງແພັກເກດທັງໝົດ, ແພັກ tarball ທີ່ vendor ແລ້ວລົງໃນ `artifacts/`, ກວດສອບທຸກ tarball ເພື່ອໃຫ້ແນ່ໃຈວ່າມີໄຟລ໌ `dist/vendor/{core,dom}` ທີ່ຈຳເປັນ, ຫ້າມ `/src/`, `/tests/`, `node_modules/`, `workspace:`, `link:`, ແລະ ສະຕຣິງ `@zealakit/datagrid-{core,dom}` ທີ່ຍັງບໍ່ໄດ້ຂຽນຄືນກ່ອນເຜີຍແຜ່.

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **ການຕັດສິນໃຈອອກແບບທີ່ຍັງເປີດຢູ່ (`AGENTS.md`, `packages/core/README.md`)**:
  - **ADR 0006 (ເປີດ)**: ການວາງຊັ້ນຕົວແກ້ໄຂລອຍ (`DataGridEditor` ປັດຈຸບັນ render ເປັນ slot ລາຍເຊລທີ່ເປັນກາງຕໍ່ຊັ້ນ ເຊື່ອມຕໍ່ກັບ `createLayer`).
  - **ADR 0007 (ເລື່ອນ)**: TanStack Table adapter ສະເພາະ (ຮອງຮັບສະເພາະການເຮັດວຽກຮ່ວມກັນ `fromTanStackTable(table).sync()`).
  - **ຂໍ້ແລກປ່ຽນ Keyboard & ARIA**: `Tab`/`Shift+Tab` ຖືກກັກໄວ້ພາຍໃນຕາຕະລາງຕາມຄ່າເລີ່ມຕົ້ນ (`keyboard.tabBehavior: "exit"` ເປັນຕົວເລືອກເປີດໃຊ້); ຍັງບໍ່ມີໂມເດວຄວາມສາມາດ ARIA ສຳລັບສະຖານະ disabled.
- **ຂອບເຂດການທົດສອບທີ່ຍັງບໍ່ໄດ້ຢືນຢັນ / ຖືກຈຳກັດ**:
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.lo-LA.md): ຕາຕະລາງຕົວອ່ານໜ້າຈໍດ້ວຍມື (NVDA, JAWS, VoiceOver macOS/iOS, TalkBack) ແລະ ຕາຕະລາງ IME (Safari/Firefox ສຳລັບພາສາຍີ່ປຸ່ນ, ຈີນຕົວຫຍໍ້, ເກົາຫຼີ, ຫວຽດນາມ Telex) ຢູ່ໃນສະຖານະ `not run`.
  - [`README.md`](../../../README.md) ຮາກ: ຕາຕະລາງຕົວອ່ານໜ້າຈໍດ້ວຍມື ແລະ hydration ຍັງບໍ່ສົມບູນສຳລັບ `v1.0.0-beta.1`.
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91): ການທົດສອບ browser ຖືກຂ້າມໃນ user agent ທີ່ບໍ່ແມ່ນ Chrome (`it.skipIf(!navigator.userAgent.includes("Chrome"))`).
- **ຂໍ້ຈຳກັດດ້ານສະຖາປັດຕະຍະກຳ & ກໍລະນີຂອບ**:
  - **ການສ້າງ View ຄືນໃໝ່**: ການເພີ່ມ/ລຶບ/ຈັດລຽງແຖວໃໝ່ໃນ `updateView({ rows })` ຈະສ້າງ map ພາຍໃນຄືນໃໝ່ (ເສັ້ນທາງໄວ `O(replaced rows)` ໃຊ້ໄດ້ສະເພາະເມື່ອຄວາມຍາວແຖວ, ID ແລະ ລຳດັບບໍ່ປ່ຽນແປງ).
  - **ການສ້າງອິນສແຕນທີ່ຖືກຈັດການຄືນໃໝ່**: ການສະຫຼັບ `features` ທີ່ອີງໃສ່ໂມດູນ ຫຼື ປ່ຽນເອກະລັກ `onCellsChange` ເທິງ `<DataGrid>` ຈະທຳລາຍ ແລະ ສ້າງ store ຄືນໃໝ່ (ເລື່ອນໄວ້ຂະນະແກ້ໄຂ).
  - **ແຄສບາງສ່ວນໃນໂໝດ Server**: ການຄົ້ນຫາຄອບຄຸມສະເພາະແຖວທີ່ໂຫຼດແລ້ວ; ການສຳເນົາສ່ວນທີ່ຍັງບໍ່ໂຫຼດໄດ້ເຊລວ່າງ; ການວາງໃສ່ຕົວແທນຖືກບລັອກ; `updateView({ columns })` ເຮັດໃຫ້ accessor ຂອງເຊີບເວີເສຍຫາຍ.
  - **ການແຈ້ງເຕືອນໂຄງຮ່າງແບບ Synchronous**: Core ສົ່ງການແຈ້ງເຕືອນໂຄງຮ່າງ/ຂະໜາດແບບ synchronous, ດັ່ງນັ້ນ hooks ບັນທຶກເຊັ່ນ `useDataGridLayoutState` ຄວນໃຊ້ `debounceMs`.

---

## 6. Discrepancies & Follow-ups

ຄວາມບໍ່ກົງກັນຕໍ່ໄປນີ້ຖືກພົບເຫັນໃນລະຫວ່າງການກວດສອບເບື້ອງຕົ້ນ ແລະ **ໄດ້ຮັບການແກ້ໄຂແລ້ວ** (ນະໂຍບາຍຫຼາຍ adapter `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` ທຽບກັບ `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` ລົ້ມເຫຼວຖ້າແພັກເກດໃດວາງ `@zealakit/ui-engine` ໃນ `peerDependencies`, ເຊິ່ງຂັດແຍ່ງໂດຍກົງກັບ `packages/react/package.json:54`, `.changeset/ui-engine-peer.md`, ແລະ `scripts/validate-package.ts:206-210`, ທີ່ຕ້ອງການ `"@zealakit/ui-engine": "^1.0.0-beta.1"` ໃນ `peerDependencies`. ນອກຈາກນີ້, `packages/vue`, `packages/svelte`, ແລະ `packages/vanilla` import `@zealakit/ui-engine` ໃນ `src/` ແຕ່ລະບຸໄວ້ສະເພາະໃນ `devDependencies`.
2. **`scripts/check-engine-usage.ts` ທຽບກັບ `packages/dom/src`**: `scripts/check-engine-usage.ts:5` ຕ້ອງການໃຫ້ `"dom"` import `@zealakit/ui-engine`, ແຕ່ `packages/dom/src` ບໍ່ມີການ import `@zealakit/ui-engine` ໃດໆ.
3. **ຄວາມສາມາດໃນການເຜີຍແຜ່ຂອງ Vue / Svelte / Vanilla**: `AGENTS.md` (ແຖວ 24, 31, 61) ແລະ `.changeset/README.md` ອະທິບາຍ Vue/Svelte ວ່າເປັນສ່ວນຕົວ/ຍັງບໍ່ເຜີຍແຜ່ ແລະ ລະບຸວ່າມີແຕ່ React ເທົ່ານັ້ນທີ່ເຜີຍແຜ່ໄດ້, ໃນຂະນະທີ່ `packages/{vue,svelte,vanilla}/package.json` ປະກາດ `"private": false`, `"version": "1.0.0-beta.1"`, ແລະ `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` ຢືນຢັນວ່າ Vue ແລະ Svelte ເຜີຍແຜ່ໄດ້; `scripts/publish.ts:8-13` ເຜີຍແຜ່ທັງສີ່ adapter; ແລະ `artifacts/` ເກັບ tarball `1.0.0-beta.1.tgz` ສຳລັບທັງສີ່.
4. **ຂໍ້ຈຳກັດທີ່ລ້າສະໄໝໃນ `README.md` ຮາກ**: `README.md:115-118` ອ້າງວ່າບໍ່ມີການຈັດລຽງ, ກັ່ນຕອງ, ແບ່ງໜ້າ, virtualizer, HTML clipboard, ຫຼື fill handle ໃນຕົວ, ເຊິ່ງຂັດແຍ່ງກັບໂມດູນທີ່ຈັດຕັ້ງປະຕິບັດ ແລະ ສົ່ງອອກໃນ `packages/react/src/index.ts`.
5. **`DG0012` ທີ່ບໍ່ໄດ້ບັນທຶກໄວ້ໃນ `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` ກຳນົດ `DG0012` (ໂຍນໃນ `packages/core/src/view/row-patch.ts:56,63`), ເຊິ່ງຖືກລະເວັ້ນຈາກ `packages/core/README.md:375-387`.
6. **ຕາຕະລາງໂມດູນທີ່ບໍ່ສົມບູນໃນ `packages/core/README.md`**: `packages/core/README.md:32-45` ລະບຸ 12 ໂຟນເດີໂດເມນ ແລະ ລະເວັ້ນ 6 ໂຟນເດີທີ່ເຄື່ອນໄຫວ (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) ທີ່ມີຢູ່ໃນ `packages/core/src/`, `packages/core/package.json`, ແລະ `scripts/check-domains.ts`.
7. **ຖ້ອຍຄຳກ່ຽວກັບໂມເດວຄວາມສາມາດໃນ `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` ແລະ `packages/core/README.md:425-426` ລະບຸວ່າບໍ່ມີໂມເດວຄວາມສາມາດ disabled/read-only, ໃນຂະນະທີ່ `capabilities`, `isCellEditable`, `setCapabilities`, ແລະ `aria-readonly` ຖືກຈັດຕັ້ງປະຕິບັດ ແລະ ບັນທຶກໄວ້ໃນ `packages/core/README.md:77-119` ແລະ `packages/react/CHANGELOG.md:38-45` (ຂາດສະເພາະໂມເດວສະຖານະ/ARIA `disabled` ແຍກຕ່າງຫາກ).
8. **ຊື່ແທນ `grid` ທີ່ເຊື່ອມສະພາບໃນ `AGENTS.md`**: `AGENTS.md:161-163` ກ່າວເຖິງຊື່ແທນ `grid` ທີ່ເຊື່ອມສະພາບເທິງ Prebuilt `DataGrid`, ໃນຂະນະທີ່ `packages/react/src/components/prebuilt/data-grid.tsx` ແລະ `props-types.ts` ຮັບສະເພາະ `instance` ເທົ່ານັ້ນ.
