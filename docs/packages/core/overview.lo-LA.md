# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

ເຄື່ອງຈັກຫຼັກ (core engine) ຂອງ Zealakit Data Grid (Zealagrid) ທີ່ບໍ່ຂຶ້ນກັບ framework ແລະ ເຮັດວຽກແບບ headless. ບໍ່ມີ DOM, ບໍ່ມີ React, ບໍ່ມີ Vue, ບໍ່ມີ Svelte ຢູ່ໃນນີ້ — ມີພຽງ state, commands ແລະ subscriptions.

## Installation

```bash
pnpm add @zealakit/datagrid
```

ຖ້າທ່ານໃຊ້ framework adapter (`@zealakit/datagrid-react`, `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, ຫຼື `@zealakit/datagrid-vanilla`), ໃຫ້ຕິດຕັ້ງ `@zealakit/datagrid` ພ້ອມກັບ adapter ຂອງທ່ານ ແລະ `@zealakit/ui-engine`.

## What it is

`createGridStore(options)` ສົ່ງຄືນ store ຕໍ່ instance. Adapter ຈະເອີ້ນ commands ແລະ ອ່ານ snapshots; store ຈະແຈ້ງເຕືອນ subscribers ເມື່ອສະຖານະການໂຕ້ຕອບປ່ຽນແປງ.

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

Core ຖືກຈັດລະບຽບຕາມໂຟນເດີ domain; ແຕ່ລະໂຟນເດີມີ `index.ts` ແລະ ຖືກເປີດເຜີຍເປັນ subpath (`@zealakit/datagrid/<domain>`). `pnpm check:domains` ບັງຄັບໃຊ້ທິດທາງການ import.

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`, ການປຽບທຽບຄວາມເທົ່າກັນ, listener guard, ລະຫັດ `GridError` / `GridRangeError` |
| `view` | ປະເພດ column/range/capability, ລຳດັບການນຳທາງ, cell model, ເລຂາຄະນິດຂອງ range ແລະ edge flags |
| `store` | ແກນກາງຮ່ວມ (shared kernel): state, notification passes, commit-state transaction |
| `headers` | ປ້າຍຊື່ຄໍລຳ A/B/C, ການປັບແຕ່ງຄ່າ header ໃຫ້ເປັນມາດຕະຖານ |
| `sizing` | ຂະໜາດຕາມ ID ທີ່ໝັ້ນຄົງ, resize sessions, ຂອບເຂດ min/max |
| `selection` | active/selected cell, ranges, ການເລືອກທັງແຖວ/ຄໍລຳ/ທັງໝົດ |
| `editing` | edit sessions, ການຈັດການ validation/commit, ປະເພດ batch change |
| `history` | undo/redo ຕາມ operation |
| `clipboard` | TSV codec ທີ່ມີ tag, ການວາງແຜນ copy/cut/paste/clear |
| `keyboard` | ປັບ `KeyboardInput` → `KeyboardResult` ໃຫ້ເປັນມາດຕະຖານ, key bindings, `getKeyboardIntent` (ບໍ່ມີ DOM) |
| `modules` | ສັນຍາ feature-module, ແກນ module ທີ່ຖືກຈຳກັດ, pipeline view-stage ຂອງ row-model |
| `row-model` | ໂມດູນ sorting, filtering, search, grouping, aggregates, tree ແລະ pagination |
| `columns` | ການສະແດງ/ເຊື່ອງຄໍລຳ, ລຳດັບ, ການປັກໝຸດ (pinning), ກຸ່ມ header ຫຼາຍລະດັບ ແລະ flex widths |
| `rows` | ການເລືອກແຖວດ້ວຍ checkbox, detail panels, pinned rows ແລະ ຕົວວາງແຜນ CRUD ຂອງແຖວ |
| `fill` | ການຂຽນເປັນກຸ່ມ (`transaction`, `fill`, `replace`), ການຕໍ່ເນື່ອງຊຸດຂໍ້ມູນ, ຂໍ້ຜິດພາດຕໍ່ເຊລ |
| `data-source` | cache ບລັອກຂອງເຊີບເວີ, ການຂັບໄລ່ LRU, placeholder IDs ແລະ optimistic write overlays |
| `serialization` | ການສົ່ງອອກ/ນຳເຂົ້າ CSV ຕາມ RFC 4180 ແລະ ການທຳຄວາມສະອາດ layout-state ທີ່ບໍ່ໜ້າເຊື່ອຖື |
| `grid` | ຮາກການປະກອບ (`createGridStore`), `updateView`, ການປ່ຽນແປງ capability ໃນ runtime |

## Invariants

1. **ຕົວຕົນແມ່ນເຊີງຕັກກະ.** `{ rowId, columnId }` ຈາກ `getRowId` ແລະ column IDs ຂອງທ່ານ. ID ທີ່ຊ້ຳກັນຈະຖືກປະຕິເສດໃນຕອນສ້າງ. ຕຳແໜ່ງໃນ array ບໍ່ເຄີຍເປັນຕົວຕົນ.
2. **ຢ່າງລະໜຶ່ງ.** ສູງສຸດໜຶ່ງ active cell, ໜຶ່ງ selected cell, ໜຶ່ງ raw range, ແລະ ໜຶ່ງ editing session ຕໍ່ instance.
3. **ການເລືອກຖືກແຊ່ແຂງໃນຂະນະທີ່ແກ້ໄຂ.** ການປ່ຽນການເລືອກ ຫຼື range ຈະໂຍນຂໍ້ຜິດພາດໃນລະຫວ່າງການແກ້ໄຂ.
4. **ຮ່າງ (Drafts) ບໍ່ເຄີຍແຕະຕ້ອງ `rows`.** Session ຈະເກັບ `initialValue` / `draftValue`; ມີພຽງ `commitEdit` (ຫຼື batch callback) ເທົ່ານັ້ນທີ່ສາມາດຂຽນຂໍ້ມູນແອັບພລິເຄຊັນໄດ້.
5. **ກວດສອບກ່ອນ, ແລ້ວຈຶ່ງ commit.** Validation ຈະເຮັດກ່ອນ commit callback ທາງເລືອກ; validation ທີ່ລົ້ມເຫຼວຈະເຮັດໃຫ້ session ເປີດຢູ່ໂດຍທີ່ draft ຍັງຄົງຢູ່.
6. **ຜົນລັບແບບ async ຖືກປ້ອງກັນໄວ້.** ຜົນລັບ validation/commit ທີ່ມາຊ້າຈະຖືກຖິ້ມ ຖ້າ session id, draft revision ຫຼື instance ມີການປ່ຽນແປງ.
7. **No-ops ແມ່ນງຽບ.** ການຕັ້ງຄ່າເດີມຈະບໍ່ແຈ້ງເຕືອນ subscribers ຫຼື ເພີ່ມ `version` (ຍົກເວັ້ນ clipboard batches ທີ່ສຳເລັດ, ເຊິ່ງຈະເພີ່ມມັນ).
8. **ການແຈ້ງເຕືອນແມ່ນຕໍ່ເຊລ.** Cell subscriber ຈະເຮັດວຽກພຽງແຕ່ເມື່ອການເປັນສະມາຊິກ, ສະຖານະການແກ້ໄຂ, ຫຼື `dataVersion` ຂອງເຊລນັ້ນປ່ຽນແປງ.
9. **Core ບໍ່ມີ DOM.** ບໍ່ມີ events, focus, portals, IME, ຫຼື ການເຂົ້າເຖິງ clipboard. Adapters ເປັນຜູ້ແປ.
10. **ຜູ້ຂຽນພຽງຄົນດຽວ.** `rows` ປ່ຽນແປງຜ່ານ application callbacks ເທົ່ານັ້ນ — ລວມທັງ cut/paste/undo.
11. **ການອັບເດດ view ແມ່ນ atomic.** `updateView` ຈະກວດສອບ row/column model ທັງໝົດກ່ອນປ່ຽນແປງ state; ID ທີ່ຊ້ຳກັນ ຫຼື ຂໍ້ຈຳກັດທີ່ບໍ່ຖືກຕ້ອງຈະເຮັດໃຫ້ view ກ່ອນໜ້າບໍ່ຖືກແຕະຕ້ອງ.
12. **Listeners ຖືກແຍກອອກຈາກກັນ.** Listener ທີ່ໂຍນຂໍ້ຜິດພາດບໍ່ເຄີຍບລັອກຕົວອື່ນ, ແລະ selection commands ທີ່ເລື່ອນໄວ້ຈະລະບາຍອອກໃນຮອບດຽວກັນສະເໝີ. ຖ້າບໍ່ມີ `onListenerError` ຂໍ້ຜິດພາດທຳອິດ (ຫຼື `AggregateError`) ຈະຖືກໂຍນຄືນຫຼັງຈາກຮອບນັ້ນ; ຖ້າມີ, ຂໍ້ຜິດພາດຈະຖືກລາຍງານຢູ່ທີ່ນັ້ນ ແລະ ບໍ່ມີການໂຍນຄືນ. Core ບໍ່ເຄີຍ log.
13. **ສອງເວີຊັນ.** `version` ປ່ຽນເມື່ອ snapshot ປ່ຽນແປງ; `dataVersion` ປ່ຽນພຽງແຕ່ເມື່ອຂໍ້ມູນ ຫຼື view ປ່ຽນ, ບໍ່ເຄີຍປ່ຽນເມື່ອປ່ຽນພຽງການເລືອກ.
14. **Capabilities ຄວບຄຸມການປ່ຽນແປງ.** ທຸກ capability ເລີ່ມຕົ້ນເປັນເປີດໃຊ້ງານ. ໂໝດອ່ານຢ່າງດຽວລະດັບ grid ແລະ ຄວາມສາມາດໃນການແກ້ໄຂຕໍ່ເຊລຈະຖືກກວດສອບໂດຍ store ກ່ອນເສັ້ນທາງ mutation ໃດໆ.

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

Capabilities ທີ່ແກ້ໄຂແລ້ວສາມາດເອີ້ນຈາກ `getCapabilities()`; ຄວາມສາມາດໃນການແກ້ໄຂຖືກສອບຖາມດ້ວຍ `isCellEditable(cell)`. ລຳດັບຄວາມສຳຄັນ:

1. `editable: false` ຈະບລັອກການແກ້ໄຂໂດຍບໍ່ຄຳນຶງເຖິງ `isCellEditable`.
2. `isCellEditable` ຖືກປະເມີນກັບ object row/column ປັດຈຸບັນໃນທຸກໆການກວດສອບ; ມັນບໍ່ເຄີຍຖືກ cache, ແລະ resolver ທີ່ໂຍນຂໍ້ຜິດພາດຈະຖືກຖືວ່າແກ້ໄຂບໍ່ໄດ້.
3. `selectable` ຄວບຄຸມ selection commands; `rangeSelectable` ຄວບຄຸມການເລືອກ range/header ເພີ່ມເຕີມ. ການເລືອກເຊລດຽວຍັງເຮັດວຽກເມື່ອມີພຽງ `rangeSelectable` ເປັນ `false`.
4. ທຸງ clipboard ແມ່ນເປັນອິດສະຫຼະຕໍ່ກັນ. Copy ບໍ່ຕ້ອງການຄວາມສາມາດໃນການແກ້ໄຂ; cut/paste/clear ຕ້ອງການຄວາມສາມາດໃນການແກ້ໄຂສຳລັບທຸກເຊລທີ່ໄດ້ຮັບຜົນກະທົບ ແລະ ນຳໃຊ້ແບບ atomic.

Mutations ທີ່ຖືກບລັອກຈະສົ່ງຄືນຜົນລັບທີ່ຊັດເຈນ (`not-editable` ພ້ອມເຊລທີ່ໄດ້ຮັບຜົນກະທົບ, `disabled`). Cut/paste/clear ກວດສອບເຊລເປົ້າໝາຍທັງໝົດກ່ອນ batch callback, ດັ່ງນັ້ນສິດທິທີ່ປະສົມກັນຈະບໍ່ຂຽນບາງສ່ວນ. Undo/redo ຈະຖືກບລັອກເມື່ອ grid ເປັນ read-only ຫຼື ເຊລເປົ້າໝາຍບໍ່ສາມາດແກ້ໄຂໄດ້; history stacks ຈະບໍ່ປ່ຽນແປງ. Capabilities ສາມາດປ່ຽນແປງໄດ້ໃນ runtime ໂດຍບໍ່ຕ້ອງສ້າງ instance ໃໝ່:

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

ການປິດ `editable` ຈະຍົກເລີກການແກ້ໄຂທີ່ກຳລັງເຮັດຢູ່; ການປິດ `rangeSelectable` ຈະຫຍໍ້ range. ມີພຽງເຊລທີ່ຖືກສັງເກດເຫັນເຊິ່ງຄວາມສາມາດໃນການແກ້ໄຂປີ້ນກັບເທົ່ານັ້ນທີ່ຈະໄດ້ຮັບການແຈ້ງເຕືອນ, ແລະ state subscribers ຈະໄດ້ຮັບ `version` ໃໝ່. ທັງສອງຈະໂຍນຂໍ້ຜິດພາດໃນຂະນະທີ່ notification pass ກຳລັງເຮັດວຽກ. ສິດທິຕໍ່ເຊລຍັງຕິດຕາມ `updateView`, ແລະ editing session ຈະຖືກຍົກເລີກຖ້າເຊລຂອງມັນສູນເສຍຄວາມສາມາດໃນການແກ້ໄຂ.

## Cell range state

`getCellRangeInfo(cell)` ສົ່ງຄືນ `{ inRange, isAnchor, edges }`; `edges` ໝາຍເຖິງດ້ານຂອງເຊລທີ່ຢູ່ເທິງຂອບເຂດຮອບນອກຂອງ range (`null` ເມື່ອຢູ່ນອກ range). Cell subscribers ຈະໄດ້ຮັບການແຈ້ງເຕືອນເມື່ອ membership, anchor ຫຼື edges ປ່ຽນແປງ, ດັ່ງນັ້ນການຂະຫຍາຍ range ຈະແຕະຕ້ອງພຽງແຕ່ສະມາຊິກໃໝ່ ແລະ ຂອບເກົ່າ, ບໍ່ເຄີຍແຕະພາຍໃນ.

## Keyboard

ຄີລັດເລີ່ມຕົ້ນ (ປັບມາດຕະຖານແລ້ວ, ບໍ່ມີ DOM): ປຸ່ມລູກສອນ, Shift+ລູກສອນ (ຂະຫຍາຍ), Ctrl/Cmd+ລູກສອນ (ໂດດໄປຂອບ grid; Shift ຂະຫຍາຍ), Home/End ແລະ Ctrl/Cmd+Home/End (ຈຸດເລີ່ມຕົ້ນ ແລະ ຈຸດສິ້ນສຸດຂອງແຖວ/grid; Shift ຂະຫຍາຍ), PageUp/PageDown (Shift ຂະຫຍາຍ), Delete/Backspace (`clear-requested`; adapter ຈະເອີ້ນ `clearSelectedCells`), Shift+Space (ເລືອກແຖວ), Ctrl/Cmd+Space (ເລືອກຄໍລຳ), Ctrl/Cmd+A (ເລືອກທັງໝົດ). Space ທຳມະດາຍັງຄົງເລີ່ມ type-to-edit. Tab, Enter, Escape, F2 ແລະ type-to-edit ແມ່ນຖືກກຳນົດຕາຍຕົວ.

`KeyboardOptions.bindings` ຂຽນທັບຄີລັດຕໍ່ intent (`DEFAULT_KEYBOARD_BINDINGS` ລາຍຊື່ທັງໝົດ). Intent ທີ່ລະບຸໄວ້ຈະຖືກຜູກມັດກັບຄີລັດທີ່ໃຫ້ໄວ້ຢ່າງແນ່ນອນ; `null` ຈະປິດການໃຊ້ງານມັນ. ການໂດດໄປຫາເຊລທີ່ບໍ່ຫວ່າງຖັດໄປໂດຍອີງໃສ່ຂໍ້ມູນຍັງບໍ່ທັນໄດ້ຖືກພັດທະນາ; ການເຄື່ອນຍ້າຍໄປຂອບຈະໄປຫາຂອບເຂດຂອງ grid.

## Feature modules

`GridOptions.modules` ປະກອບ feature modules ໃນຕອນສ້າງ. Module ຈະໄດ້ຮັບ kernel ທີ່ຖືກຈຳກັດ (ອ່ານ snapshots, `notifyCells`, `touchDataCells`, ແລະ `commitCellChanges` ພາຍໃຕ້ write lock; ບໍ່ມີ raw mutable maps) ແລະ ສົ່ງຄືນ `{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }`. ຄົ້ນຫາດ້ວຍ `store.getModule(name)`. ຊື່ຕ້ອງບໍ່ຊ້ຳກັນ (`DG0010`).

ຂັ້ນຕອນ Row-model (`deriveView`) ມີປະເພດຄື: `filter | sort | group | paginate`. ພວກມັນເຮັດວຽກຕາມລຳດັບມາດຕະຖານນັ້ນໂດຍບໍ່ຄຳນຶງເຖິງລຳດັບການລາຍຊື່ (`store.deriveRowOrder(rowIds)`); ສອງຂັ້ນຕອນທີ່ມີປະເພດດຽວກັນຈະຖືກປະຕິເສດ (`DG0011`). ລຳດັບການນຳທາງຈະປະຕິບັດຕາມ view ທີ່ສະແດງອອກມາໂດຍອັດຕະໂນມັດ.

## Row model: sorting, filtering, search, tree, pagination

ຄຸນສົມບັດ Row-model ແມ່ນ modules (`GridOptions.modules`). Pipeline ເປັນເຈົ້າຂອງແຖວ **ຕົ້ນສະບັບ (source)** ແລະ ສ້າງແຖວ **ທີ່ສະແດງ (displayed)** ຜ່ານຂັ້ນຕອນຕາມລຳດັບຄົງທີ່: filter → sort → group (tree) → paginate. Selection, range, clipboard, history ແລະ virtualization ຈະເຫັນພຽງແຕ່ແຖວທີ່ສະແດງ, ດັ່ງນັ້ນຈຶ່ງບໍ່ມີ selection model ທີສອງ; ລຳດັບທີ່ສະແດງຈະຖືກນຳໃຊ້ຜ່ານ view update ດຽວກັນກັບ `updateView`, ເຊິ່ງຈະໜີບ (clamp) ການເລືອກ ແລະ ຫຍໍ້ range ທີ່ບໍ່ຖືກຕ້ອງ.

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting** (`createSortingModule`): `SortingModel` ຫຼາຍຄໍລຳ, ໝັ້ນຄົງ, ຄຳນວນ key ໜຶ່ງຄັ້ງຕໍ່ແຖວຕໍ່ຮອບ, comparators `compareText` (`Intl.Collator`, numeric), `compareNumber`, `compareDate`, `compareBy`, ແລະ `autoCompare` ແບບປະສົມ. ຕົວເລືອກຄໍລຳຢູ່ໃນ `GridColumn.sort` (`sortable`, `comparator`, `value`, `undefined`, `descFirst`). `toggleSort` ໝູນວຽນ asc → desc → none. `manual: true` ເກັບພຽງແຕ່ model.
- **Filtering** (`createFilteringModule`): AND ຂ້າມຄໍລຳບວກກັບ quick filter; ຕົວທີ່ມີໃນຕົວ `includesText` (ບໍ່ຈຳແນກຕົວພິມໃຫຍ່-ນ້ອຍ/ວັນນະຍຸດ), `equals`, `notEquals`, `inSet`, `between`, `isEmpty`, `isNotEmpty`, `startsWith`, `regex` (ຈຳກັດຄວາມຍາວ, pattern ທີ່ຜິດພາດຈະບໍ່ກົງກັບຫຍັງ) ແລະ ຕົ້ນໄມ້ `FilterExpression` (`filter.fn: "expression"`). `getColumnFacets` ສົ່ງຄືນຄ່າແບບ Excel ແລະ ຈຳນວນນັບເທິງແຖວທີ່ຜ່ານຕົວກອງອື່ນໆທັງໝົດ. ຕົວເລືອກຄໍລຳ: `GridColumn.filter`.
- **Search** (`createSearchModule`): ຊອກຫາ ແລະ ໄຮໄລ້, ບໍ່ແມ່ນການກອງ. ຜົນທີ່ກົງກັນແມ່ນທີ່ຢູ່ເຊລຕາມລຳດັບການນຳທາງ (ຈຳກັດຢູ່ `maxMatches`); `next`/`previous` ເລື່ອນ active cell.
- **Tree** (`createTreeModule({ getParentId })`): ແຖວຕົ້ນໄມ້ແມ່ນແຖວຂໍ້ມູນທຳມະດາ. ແຖວລະດັບດຽວກັນຮັກສາລຳດັບການຈັດລຽງ; `filterMode` ແມ່ນ `keep-ancestors` (ຄ່າເລີ່ມຕົ້ນ) ຫຼື `leaf-only`. `flattenSubRows` ປ່ຽນຂໍ້ມູນທີ່ຊ້ອນກັນເປັນລາຍການຮາບພຽງ. `getRowInfo(rowId)` ສົ່ງຄືນ depth, `canExpand`, `expanded`, `setSize` ແລະ `posInSet` ສຳລັບ ARIA.
- **Pagination** (`createPaginationModule`): ຕັດແບ່ງລຳດັບທີ່ຮາບພຽງແລ້ວ; `manual: true` + `rowCount` ສຳລັບ server paging. Range ທີ່ຈຸດປາຍອອກນອກໜ້າຈະຫຍໍ້ໄປຫາ active cell. ການຂ້າມຂອບເຂດໜ້າດ້ວຍຄີບອດຈະຖືກໜີບໄວ້ (ມັນບໍ່ປ່ຽນໜ້າ).
- **Grouping** (`createGroupingModule`): ຈັດກຸ່ມຕາມໜຶ່ງ ຫຼື ຫຼາຍຄໍລຳພ້ອມດ້ວຍ aggregates (`GridColumn.aggregate`: `sum`, `avg`, `min`, `max`, `count`, `countDistinct` ຫຼື ຟັງຊັນ) ແລະ footer ທາງເລືອກ. ຫົວຂໍ້ກຸ່ມ ແລະ footer ແມ່ນ **ແຖວສັງເຄາະ (synthetic rows)** ທີ່ມີ `GroupRowId` ທີ່ interned (`{ kind, path }`, ເສັ້ນທາງທີ່ເທົ່າກັນຈະໃຫ້ object ດຽວກັນ). Core ບໍ່ເຄີຍສົ່ງພວກມັນໄປຫາ application callbacks, ພວກມັນແກ້ໄຂບໍ່ໄດ້, paste ແລະ cut ຂ້າມພວກມັນ (`not-editable`), ແລະ copy ຂຽນຂໍ້ຄວາມທີ່ສະແດງຂອງພວກມັນ: ກະແຈກຸ່ມໃນຄໍລຳທີ່ຈັດກຸ່ມ, ແລະ aggregate ທີ່ຄຳນວນແບບ lazy ແລະ cached ໃນບ່ອນອື່ນ. `getRowKind`, `getRowInfo` (ຄວາມເລິກ, ຕົວນັບ ARIA), `getGroupChildren` ແລະ `getAggregate` ອະທິບາຍພວກມັນ. ການແກ້ໄຂເຊລຂໍ້ມູນຈະຍົກເລີກພຽງແຕ່ aggregates ຂອງກຸ່ມບັນພະບຸລຸດຂອງມັນ ແລະ ແຈ້ງເຕືອນສະເພາະເຊລເຫຼົ່ານັ້ນ; ການປ່ຽນແທນແຖວຕົ້ນສະບັບຈະໂຫຼດພວກມັນຄືນໃໝ່ຫຼັງຈາກນຳໃຊ້ view. Module ຫໍ່ຄໍລຳທີ່ Core ເຫັນເພື່ອໃຫ້ແຖວສັງເຄາະສາມາດສະໜອງຄ່າໄດ້ (`store.getCellValue(cell)` ອ່ານຄ່າທີ່ສະແດງ). ມັນບໍ່ສາມາດປະສົມກັບ tree module (ທັງສອງແມ່ນຂັ້ນຕອນ `group`). ເມື່ອໃຊ້ grouping, `rowId` ຈາກ view ສາມາດເປັນ `GroupRowId`.

ກົດລະບຽບ: ຄຳສັ່ງ sort/filter/expand ບໍ່ເຄີຍໂຍນຂໍ້ຜິດພາດໃນຂະນະທີ່ແກ້ໄຂ; ແຖວທີ່ຖືກແກ້ໄຂຈະຖືກ **ປັກໝຸດຢູ່ກັບທີ່** ຈົນກວ່າການແກ້ໄຂຈະສິ້ນສຸດ (`rowModel.deferReorderWhileEditing`, ຄ່າເລີ່ມຕົ້ນ `true`), ຈາກນັ້ນຈຶ່ງຍ້າຍ. `rowModel.selectionOnHide` ແມ່ນ `"clamp"` (ຄ່າເລີ່ມຕົ້ນ) ຫຼື `"clear"`. ການປ່ຽນແປງຂໍ້ມູນຈະເອີ້ນໃຊ້ພຽງແຕ່ຂັ້ນຕອນທີ່ອ່ານຄໍລຳທີ່ປ່ຽນແປງ (ການແກ້ໄຂຄໍລຳທີ່ບໍ່ໄດ້ຈັດລຽງຈະບໍ່ຈັດລຽງໃໝ່). ແຖວທີ່ເຊື່ອງໄວ້ຈະຖືກຍົກເວັ້ນຈາກ copy/paste ແລະ ບໍ່ສາມາດ undo ໄດ້ຈົນກວ່າຈະສະແດງອີກຄັ້ງ. `getRowSourceIndex(rowId)` ແລະ `getSourceRowCount()` ເປີດເຜີຍຕຳແໜ່ງຕົ້ນສະບັບ. ຍັງບໍ່ທັນໄດ້ພັດທະນາ: `crossPageNavigation: "turn-page"`, ການຈັດລຽງກຸ່ມຕາມ aggregate, ແລະ pinned footer (footer ແມ່ນແຖວສຸດທ້າຍຂອງໜ້າສຸດທ້າຍ).

## Column layout

`createColumnsModule` (`@zealakit/datagrid/columns`) ເປັນເຈົ້າຂອງ column view `{ order, hidden, pinned: { left, right } }` ແລະ header `groups` ທາງເລືອກ. ມັນເປັນຂັ້ນຕອນຄໍລຳໃນ pipeline: host ເກັບຄໍລຳຕົ້ນສະບັບ ແລະ ນຳໃຊ້ພຽງແຕ່ຄໍລຳທີ່ສະແດງໃຫ້ Core (ປັກໝຸດຊ້າຍ, ກາງ, ປັກໝຸດຂວາ), ດັ່ງນັ້ນການນຳທາງ, clipboard ແລະ ການເລືອກຈະເຫັນ column model ດຽວ. ຄຳສັ່ງ (`setColumnHidden`, `toggleColumn`, `showAllColumns`, `moveColumn`, `setColumnOrder`, `pinColumn`) ສົ່ງຄືນສະຖານະ (`unchanged`, `unknown-column`, `not-hideable`, `not-reorderable`, `last-visible`); ການຍ້າຍຖືກໜີບຢູ່ໃນກຸ່ມປັກໝຸດຂອງຄໍລຳ. ຄໍລຳຮັບ `hideable`, `reorderable` ແລະ `flex`; `setContainerWidth` ແຈກຢາຍຄວາມກວ້າງທີ່ເຫຼືອໃຫ້ກັບຄໍລຳ `flex` ຈົນກວ່າຄວາມກວ້າງຂອງຜູ້ໃຊ້ຈະກຳນົດພວກມັນຄົງທີ່. ການຍ້າຍຈະຄຳນວນ view ຄືນໃໝ່ໜຶ່ງຄັ້ງ (`subscribeView`) ແລະ ບໍ່ແຈ້ງເຕືອນ cell subscribers.

## Row features

`createRowsModule` (`@zealakit/datagrid/rows`, ຕິດຕັ້ງເປັນ `rows()` ໃນ React) ເພີ່ມ:

- **ການເລືອກແຖວ** (ບັນທຶກທີ່ໝາຍຕິກ, ແຍກຈາກ cell range): `{ mode: "include" | "exclude", ids }`. ການເລືອກທັງໝົດໃຊ້ໂໝດ exclude (O(1), "ທັງໝົດຍົກເວັ້ນ"); `toggleRow`, `selectRows`, `selectRowRange` (ລຳດັບທີ່ສະແດງ), `selectAllRows({ scope })`, `getRowSelectionSummary`, ແລະ `subscribeRowChecked` ຕໍ່ແຖວ. `isRowSelectable` ແລະ `mode: "single"` ຖືກເຄົາລົບ; ການລ້າງການເລືອກແຖວບໍ່ເຄີຍແຕະຕ້ອງ cell range.
- **Detail rows**: ສະຖານະການຂະຫຍາຍ, `getDetailPanelId` (ສຳລັບ `aria-controls`) ແລະ `setRowDetailHeight`. Panel ບໍ່ແມ່ນແຖວນຳທາງ.
- **Pinned rows**: ຂັ້ນຕອນ `pin` ສຸດທ້າຍໃນ pipeline ທີ່ວາງແຖວເທິງ/ລຸ່ມໄວ້ທີ່ສົ້ນຂອງລຳດັບການນຳທາງ.
- **Row operations**: `insertRows`, `deleteRows`, `duplicateRows`, `moveRows` ແມ່ນຕົວວາງແຜນທີ່ເອີ້ນ `commitRowChanges(ops)`; Core ບໍ່ເຄີຍປ່ຽນແປງ `rows`. ແຕ່ລະການດຳເນີນການທີ່ສຳເລັດແມ່ນໜຶ່ງລາຍການຂອງ undo stack ທີ່ກວດສອບຂໍ້ຂັດແຍ່ງຂອງ module ເອງ (`undoRows`/`redoRows`; stack ຈະເຄື່ອນຍ້າຍຫຼັງຈາກສຳເລັດເທົ່ານັ້ນ). ການຈັດລຽງໃໝ່ຖືກບລັອກໃນຂະນະທີ່ sort ເປີດໃຊ້ງານ (`reorder-blocked-by-sort`) ເວັ້ນເສຍແຕ່ວ່າ `allowReorderWhileSorted`.

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **ການຂຽນເປັນກຸ່ມ** (ໂດເມນ `fill`): transactions, fill ແລະ replace ໃຊ້ເສັ້ນທາງດຽວກັນ (write lock, validation ຄືກັບ paste, ກວດສອບຄວາມສາມາດແກ້ໄຂຄືນ, ໜຶ່ງ `commitCellChanges`, ໜຶ່ງ history operation, data notifications). `transaction(fn, { label })` ຈັດຄິວ `tx.set(cell, value)`; ປະເພດ history operation `"transaction"`, `"fill"`, `"replace"` (ພ້ອມ `label` ທາງເລືອກ). ການປ່ຽນແປງຂໍ້ມູນໃນລະຫວ່າງ validation ຈະເຮັດໃຫ້ການຂຽນລົ້ມເຫຼວ. ຂໍ້ຜິດພາດ validation ຫຼ້າສຸດຂອງການຂຽນທີ່ລົ້ມເຫຼວຈະຖືກເກັບໄວ້ຕໍ່ເຊລ (`getCellError`, ລ້າງອອກໂດຍການຂຽນຄັ້ງຕໍ່ໄປຂອງເຊລ).
- **Fill**: `planFill(source, target, { mode })` → `applyFill(plan)` (ແຜນມີ version/ID ຄືກັບ paste). ເປົ້າໝາຍແມ່ນ range ຜົນລັບທັງໝົດ ແລະ ຕ້ອງຂະຫຍາຍແຫຼ່ງຕາມແກນດຽວໃນດ້ານດຽວ. `"series"` ສືບຕໍ່ຕົວເລກເຊີງເສັ້ນ, ວັນທີ/ເດືອນທີ່ມີໄລຍະຫ່າງຄົງທີ່ ແລະ ຂໍ້ຄວາມທີ່ມີຕົວເລກຕໍ່ທ້າຍ, ໂດຍມີ `column.fillSeries` ເປັນ custom hook; ຖ້າບໍ່ດັ່ງນັ້ນມັນຈະຄັດລອກ. `fillSelection("down" | "right")` ແມ່ນ Ctrl+D / Ctrl+R (`fill-down` / `fill-right` ແມ່ນ key bindings ທາງເລືອກ).
- **Tiling paste**: `planPaste(data, undefined, { fill: "tile" })` ເຮັດຊ້ຳບລັອກເທິງ range ທີ່ເລືອກເຊິ່ງເປັນຕົວຄູນຖ້ວນຂອງມັນ.
- **Replace**: `search.replaceCurrent/replaceAll(text)` ຂຽນຜ່ານການຂຽນເປັນກຸ່ມດຽວ; ລາຍການທີ່ກົງກັນແຕ່ແກ້ໄຂບໍ່ໄດ້ຈະຖືກລາຍງານໃນ `skipped`, ຄໍລຳທີ່ມີປະເພດຂໍ້ມູນຈະແປງຜ່ານ `clipboardCodec.parse`. ບໍ່ມີຄີລັດເລີ່ມຕົ້ນ.
- **ຄວາມສະດວກໃນການແກ້ໄຂ**: `enterDirection` (`"down"`, `"right"`, `"none"`), ແລະ `commitEditToRange(sessionId)` (Ctrl/Cmd+Enter ໃນ editors) ຂຽນ draft ໄປຍັງ range ທີ່ການແກ້ໄຂເລີ່ມຕົ້ນ.
- **HTML clipboard**: `parseClipboardHtml` / `serializeClipboardHtml` ອ່ານ ແລະ ຂຽນຊຸດຍ່ອຍ `<table>` ໂດຍບໍ່ມີ DOM (tokenizer; ຂໍ້ຄວາມເທົ່ານັ້ນ; script/style ຖືກຂ້າມ; spans ຂະຫຍາຍເປັນເຊລຫວ່າງ; ຄຳແນະນຳ Excel `x:num`/`x:bool` ແລະ Sheets `data-sheets-value` ກາຍເປັນຄ່າທີ່ມີປະເພດ; ຂີດຈຳກັດຂະໜາດດຽວກັນກັບ TSV).

## Dynamic data view

`updateView({ rows?, columns? })` ປ່ຽນແທນ row ແລະ/ຫຼື column model ໂດຍບໍ່ຕ້ອງສ້າງ store ໃໝ່. ມິຕິທີ່ລະເວັ້ນໄວ້ຈະຖືກຮັກສາໄວ້.

- **Atomic.** ID ທີ່ຊ້ຳກັນ ແລະ ຂໍ້ຈຳກັດຂະໜາດທີ່ບໍ່ຖືກຕ້ອງຈະໂຍນຂໍ້ຜິດພາດກ່ອນການປ່ຽນແປງ state ໃດໆ.
- **ຕົວຕົນມາກ່ອນ.** ການຈັດລຽງໃໝ່ຮັກສາ `{ rowId, columnId }`; ID ໃໝ່ສາມາດນຳທາງໄດ້, ID ທີ່ຖືກລຶບອອກຈະຢຸດການນຳທາງ.
- **`unchanged`** ໝາຍຄວາມວ່າບໍ່ມີ dimension array ໃດຖືກສົ່ງມາເປັນ reference ທີ່ແຕກຕ່າງ. Array ໃໝ່ທີ່ມີອົງປະກອບຄືກັນຍັງຖືວ່າເປັນການອັບເດດ, ແຕ່ເຊລຈະໄດ້ຮັບການແຈ້ງເຕືອນພຽງແຕ່ເມື່ອຜົນລັບ `getValue` ຕົວຈິງປ່ຽນແປງ (`Object.is`).
- **ການເລືອກ.** Active/selected cell ທີ່ຖືກຕ້ອງຈະຖືກຮັກສາໄວ້. ເຊລທີ່ຖືກລຶບຈະຖືກໜີບໄປຫາແຖວ/ຄໍລຳທີ່ຍັງເຫຼືອທີ່ໃກ້ທີ່ສຸດໃນຕຳແໜ່ງກ່ອນໜ້າ; ຜົນລັບລາຍງານ `clamped`. ຖ້າບໍ່ມີເຊລທີ່ຖືກຕ້ອງເຫຼືອຢູ່, ການເລືອກຈະຖືກລາຍງານເປັນ `cleared`. Range ຈະຖືກຮັກສາໄວ້ພຽງແຕ່ເມື່ອທັງສອງຈຸດປາຍມີຢູ່; ຖ້າບໍ່ດັ່ງນັ້ນມັນຈະຫຍໍ້ (raw range ກາຍເປັນ `null`) ແລະ ຂອບເຂດຈະຖືກຄຳນວນຄືນໃໝ່ໂດຍໃຊ້ລຳດັບໃໝ່.
- **ການແກ້ໄຂ.** ເຊລທີ່ກຳລັງແກ້ໄຂທີ່ຖືກຕ້ອງຈະຮັກສາ session ແລະ draft ຂອງມັນໄວ້ຂ້າມການປ່ຽນແທນ ແລະ ການຈັດລຽງໃໝ່ຂອງແຖວ/ຄໍລຳ. ການລຶບເຊລທີ່ກຳລັງແກ້ໄຂຈະຍົກເລີກ session. ຖ້າ async validation/commit ກຳລັງເຮັດວຽກຢູ່ ແລະ object row ຫຼື column ຂອງມັນຖືກປ່ຽນແທນ, session ຈະຖືກຍົກເລີກເພື່ອບໍ່ໃຫ້ຜົນລັບເກົ່າຖືກນຳໃຊ້. Core ບໍ່ເຄີຍ auto-commit ໃນລະຫວ່າງການອັບເດດ view.
- **ປະຫວັດ.** ປະຫວັດບໍ່ຖືກຂຽນຄືນໃໝ່ ຫຼື ຖິ້ມໄປ. ການດຳເນີນການທີ່ແນໃສ່ເຊລທີ່ຖືກລຶບຈະສົ່ງຄືນ `invalid-cell`; ການນຳ ID ດຽວກັນກັບມາໃໝ່ເຮັດໃຫ້ການດຳເນີນການມີສິດອີກຄັ້ງ, ພາຍໃຕ້ການກວດສອບຂໍ້ຂັດແຍ່ງຄ່າປັດຈຸບັນຕາມປົກກະຕິ.
- **ຂະໜາດ.** ຄວາມກວ້າງ/ຄວາມສູງທີ່ຊັດເຈນຈະຖືກຮັກສາໄວ້ຕາມ ID, ໜີບຕາມຂໍ້ຈຳກັດໃໝ່, ແລະ ຕັດອອກສຳລັບ ID ທີ່ຖືກລຶບ. ID ໃໝ່ໃຊ້ຄ່າເລີ່ມຕົ້ນທີ່ກຳນົດໄວ້. ປ້າຍຊື່ header ແລະ ຂອບເຂດ range ຈະຖືກຄຳນວນຄືນໃໝ່ຈາກລຳດັບໃໝ່.
- **ການແຈ້ງເຕືອນ.** ເຊລທີ່ປ່ຽນແປງຈະໄດ້ຮັບ data version ໃໝ່; ເຊລທີ່ບໍ່ປ່ຽນແປງຈະບໍ່ແຈ້ງເຕືອນ. Header subscriptions ຈະເຮັດວຽກເມື່ອປ້າຍຊື່/ດັດຊະນີປ່ຽນ. ການເປັນສະມາຊິກຂອງ range ຈະຖືກຄຳນວນຄືນໃໝ່ໃນການຈັດລຽງໃໝ່, ການແຊກ, ແລະ ການລຶບ.

Sorting, filtering, ແລະ pagination ຍັງຄົງເປັນຂອງແອັບພລິເຄຊັນ: ຄຳນວນ row array ທີ່ຕ້ອງການ ແລະ ເອີ້ນ `updateView`.

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

ຜົນລັບການ commit ແມ່ນແຍກອອກຈາກກັນ: `committed`, `unchanged`, `validation-failed`, `commit-failed`, `invalid-session`, `superseded`, `commit-in-progress`. ບໍ່ມີ event bus — ຜົນລັບທີ່ສຳເລັດຈະນຳເອົາ `EditChange` ມາພ້ອມ.

`Tab`/`Enter` ຖືກແກ້ໄຂໃນ core: commit ກ່ອນ, ນຳທາງພຽງແຕ່ເມື່ອຜົນລັບແມ່ນ `committed` ຫຼື `unchanged`. ການນຳທາງຈະໜີບຢູ່ທີ່ຂອບ. ປຸ່ມທີ່ພິມໄດ້ຈະເລີ່ມຕົ້ນ draft ຜ່ານຕົວເລືອກ `beginEdit`, ໜຶ່ງຄັ້ງ.

Home/End ເຄື່ອນທີ່ພາຍໃນແຖວປັດຈຸບັນ; Ctrl/Cmd+Home/End ເຄື່ອນທີ່ໄປຫາຂອບເຂດ grid; PageUp/PageDown ເຄື່ອນທີ່ຕາມ `pageRowCount` (ຄ່າເລີ່ມຕົ້ນ 10) ແລະ ໜີບ. ຮູບແບບກັບ Shift ຈະຂະຫຍາຍ range. `Ctrl` ແລະ `Meta` ແມ່ນທຽບເທົ່າກັນ; ປຸ່ມ modifier ອື່ນໆແມ່ນເປັນຂອງ browser. ຂະໜາດໜ້າແມ່ນສະໜອງໂດຍ adapter ຜ່ານ `handleKeyboardInput(store, input, { pageRowCount })`, ດັ່ງນັ້ນ Core ຈຶ່ງບໍ່ຮູ້ເຖິງ viewport/DOM.

## Clipboard and history

- ຂໍ້ມູນ Clipboard ແມ່ນເຊລ `{ kind: "value" | "empty" }`; TSV ແມ່ນຮູບແບບພາຍນອກພຽງອັນດຽວ.
- ຄໍລຳສາມາດສະໜອງ `clipboardCodec.serialize` / `clipboardCodec.parse`. ຂໍ້ຄວາມທີ່ serialized ຈະຖືກສົ່ງໄປພ້ອມກັບຄ່າດິບສຳລັບຂໍ້ຄວາມ cut/copy; ການ parse ຈະເຮັດກ່ອນ validation/commit ສຳລັບຂໍ້ຄວາມພາຍນອກ. ເຊລຫວ່າງແມ່ນການດຳເນີນການລ້າງ ແລະ ບໍ່ເຄີຍຖືກ parse. ຂໍ້ຍົກເວັ້ນຂອງ Codec ເຮັດໃຫ້ copy/cut/paste ລົ້ມເຫຼວຢ່າງຊັດເຈນ; paste ຍັງຄົງເປັນ atomic.
- ແຜນ Copy/cut/paste ມີ id + `dataVersion`, ດັ່ງນັ້ນແຜນທີ່ລ້າສະໄໝຈາກການປ່ຽນແປງຂໍ້ມູນ ແລະ ແຜນທີ່ຊ້ຳກັນ ຫຼື ກຳລັງເຮັດວຽກຈະຖືກປະຕິເສດແທນທີ່ຈະນຳໃຊ້ສອງຄັ້ງ. ການປ່ຽນການເລືອກຢ່າງດຽວບໍ່ເຮັດໃຫ້ແຜນໝົດອາຍຸ. ແຜນຈະຖືກໝາຍວ່ານຳໃຊ້ແລ້ວຫຼັງຈາກ commit ສຳເລັດເທົ່ານັ້ນ, ດັ່ງນັ້ນ batch ທີ່ລົ້ມເຫຼວສາມາດລອງໃໝ່ໄດ້; ສິ່ງນີ້ສົມມຸດວ່າ `commitCellChanges` ບໍ່ຂຽນຫຍັງເລີຍເມື່ອມັນໂຍນຂໍ້ຜິດພາດ (ແອັບເປັນເຈົ້າຂອງ atomicity).
- `planPaste(data, target?, { overflow })` ປະຕິເສດຂໍ້ມູນທີ່ບໍ່ພໍດີ (`"reject"`, ຄ່າເລີ່ມຕົ້ນ) ຫຼື ວາງສ່ວນທີ່ພໍດີ ແລະ ລາຍງານສ່ວນທີ່ເຫຼືອໃນ `plan.clipped` (`"clip"`). `parseClipboardText(text, { mode: "lenient" })` ອ່ານຂໍ້ຄວາມພາຍນອກເຊັ່ນ Excel/Sheets (ວົງຢືມທີ່ຫຼົງຢູ່ແມ່ນຕົວອັກສອນທຳມະດາ); ໂໝດ `"strict"` ເລີ່ມຕົ້ນຈະ round-trip ກັບ `serializeClipboardData`. Duplicate cache ມີຂອບເຂດ; IDs ທີ່ເກັບໄວ້ຄອບຄຸມວົງຈອນຊີວິດຂອງແອັບພລິເຄຊັນທີ່ຮອງຮັບ.
- Cut ຈັບ payload ກ່ອນ, ຈາກນັ້ນລ້າງແຫຼ່ງດ້ວຍ `commitCellChanges` batch **ອັນດຽວ**.
- `clearSelectedCells()` ໃຊ້ batch write lock ແລະ ຊ່ອງທາງປະຫວັດດຽວກັນກັບ cut, ໂດຍບໍ່ມີ clipboard payload ຫຼື validation. ມັນບັນທຶກໜຶ່ງ operation `clear`.
- ປະຫວັດເກັບຄ່າກ່ອນໜ້າ/ໃໝ່ຂອງເຊລທີ່ໄດ້ຮັບຜົນກະທົບ (ບໍ່ເຄີຍເກັບ grid snapshots). ໜຶ່ງ operation ທີ່ສຳເລັດ = ໜຶ່ງລາຍການ; ຄວາມລົ້ມເຫຼວ, no-ops ແລະ ການຍົກເລີກຈະບໍ່ຖືກບັນທຶກ. Undo/redo ໃຊ້ `commitCellChanges` ຄືນ, ເລື່ອນ stacks ຫຼັງຈາກສຳເລັດເທົ່ານັ້ນ, ແລະ ປະຕິເສດທີ່ຈະຂຽນທັບຄ່າທີ່ປ່ຽນແປງຢູ່ນອກ grid. ພວກມັນບໍ່ validate ຄືນ.
- `history.recordCommittedValues` ບັນທຶກຄ່າເປົ້າໝາຍທີ່ committed ເມື່ອແອັບພລິເຄຊັນຍັງບໍ່ທັນໄດ້ສະທ້ອນມັນໃນ store (ຕົວຢ່າງ: ການອັບເດດ React state ແບບ immutable). ມັນເລີ່ມຕົ້ນເປັນ `false`; Simple React API ເປີດໃຊ້ມັນ.

## Security notes

- `formulaGuard` (ຄ່າເລີ່ມຕົ້ນ `off`, `prefix-quote`, `strip`) ຂຽນທັບ **ຂໍ້ຄວາມ** ທີ່ copied/cut ທີ່ຂຶ້ນຕົ້ນດ້ວຍ `=`, `+`, `-`, `@`, tab ຫຼື CR (ການສັກສູດ spreadsheet). ຕົວເລກບໍ່ເຄີຍຖືກປ້ອງກັນ ແລະ ຄ່າທີ່ມີປະເພດຍັງຢູ່ໃນ payload, ດັ່ງນັ້ນ copy→paste ພາຍໃນຈຶ່ງ round-trip ໄດ້. ການຂຽນທັບຕໍ່ຄໍລຳ: `clipboardCodec.formulaGuard`; ຕໍ່ການເອີ້ນ: `copySelection({ formulaGuard })`.
- `copySelection`, `createCutPlan` ແລະ `planPaste` ທັງໝົດປະຕິເສດຫຼາຍກວ່າ `maxCells` (ຄ່າເລີ່ມຕົ້ນ 100 000) ດ້ວຍ `too-large`, ກ່ອນທີ່ຈະເຮັດວຽກ. ການ copy/cut/paste 1M ເຊລທີ່ຖືກປະຕິເສດໃຊ້ເວລາໜ້ອຍກວ່າ 50 ms ຫຼາຍ.
- Validators ແລະ commit handlers ໄດ້ຮັບ argument ທີສອງ `{ signal }` (edit validators ໄດ້ຮັບ `context.signal`). Signal ຈະ abort ເມື່ອ dispose; edit signals ຍັງ abort ເມື່ອ draft ຖືກແທນທີ່ ຫຼື session ສິ້ນສຸດ; paste validation ຍັງ abort ເມື່ອຂໍ້ມູນປ່ຽນແປງ (paste ຈາກນັ້ນສົ່ງຄືນ `stale`).
- ຂໍ້ຄວາມຜິດພາດບໍ່ເຄີຍຝັງ row/column IDs (ເບິ່ງຕາຕະລາງ error-code).

## Complexity notes

- ການປ່ຽນແປງ range ແຈ້ງເຕືອນພຽງແຕ່ເຊລທີ່ຖືກສັງເກດເຫັນເຊິ່ງ flags ປ່ຽນແປງ. Diff ຈະຍ່າງຜ່ານ symmetric difference ຂອງສີ່ຫຼ່ຽມເກົ່າ ແລະ ໃໝ່ບວກກັບຂອບເຂດຮອບນອກຂອງພວກມັນເມື່ອມັນໜ້ອຍກວ່າຈຳນວນເຊລທີ່ຖືກສັງເກດເຫັນ, ຖ້າບໍ່ດັ່ງນັ້ນຈະສະແກນເຊລທີ່ຖືກສັງເກດເຫັນດ້ວຍຂອບເຂດຈຳນວນຖ້ວນ: O(min(observed, changed region)).
- `updateView({ rows })` ແລະ `patchRows` ໃຊ້ເສັ້ນທາງ O(replaced rows) ເມື່ອຄວາມຍາວ, IDs ແລະ ລຳດັບບໍ່ປ່ຽນແປງ (ແຖວທີ່ມີ object identity ບໍ່ປ່ຽນແປງຈະບໍ່ຖືກອ່ານຄືນຜ່ານ `getRowId`). ອັນອື່ນທັງໝົດຈະສ້າງ maps ຄືນໃໝ່. ດັ່ງນັ້ນ `getRowId` ຕ້ອງໝັ້ນຄົງຕໍ່ object ແຖວ.
- `copySelection({ maxCells })` ປະຕິເສດການເລືອກເກີນ 100 000 ເຊລໂດຍຄ່າເລີ່ມຕົ້ນ (`too-large`).
- Paste validation ດຳເນີນການ validators ຕໍ່ເຊລຜ່ານ pool ຂະໜາດນ້ອຍ (`pasteValidationConcurrency`, ຄ່າເລີ່ມຕົ້ນ 16) ຫຼື ໜຶ່ງ `validateCellChanges` batch call, ແລະ ຢຸດດ້ວຍ `stale` ຖ້າຂໍ້ມູນປ່ຽນແປງ.
- ຕົວວິເຄາະ TSV ຕັດສ່ວນທຳມະດາ (slices) ແທນທີ່ຈະຕໍ່ຕົວອັກສອນເທື່ອລະຕົວ.

## Errors and result vocabulary

ການລະເມີດ state/ການໃຊ້ງານຈະໂຍນ `GridError` (ຫຼື `GridRangeError`, ເຊິ່ງເປັນ `RangeError`, ສຳລັບຕົວເລກທີ່ບໍ່ຖືກຕ້ອງ) ພ້ອມກັບ `code` ແລະ `details` ທີ່ໝັ້ນຄົງ. ຂໍ້ຄວາມບໍ່ເຄີຍຝັງ row/column IDs; ຄ່າຕ່າງໆຢູ່ໃນ `details`.

| Code | Meaning |
| --- | --- |
| `DG0001` | Row ID ຊ້ຳກັນ (`details.index`, `details.rowId`) |
| `DG0002` | Column ID ຊ້ຳກັນ |
| `DG0003` | Store ຖືກ disposed ແລ້ວ |
| `DG0004` | ຄຳສັ່ງຖືກອອກໃນລະຫວ່າງ notification pass |
| `DG0005` | ການປ່ຽນການເລືອກໃນຂະນະທີ່ edit session ເປີດໃຊ້ງານຢູ່ |
| `DG0006` | ທີ່ຢູ່ເຊລບໍ່ມີຢູ່ |
| `DG0007` | Row/column/header ID ທີ່ບໍ່ຮູ້ຈັກ |
| `DG0008` | ຂະໜາດ ຫຼື ຂໍ້ຈຳກັດຂະໜາດບໍ່ຖືກຕ້ອງ |
| `DG0009` | ການຕັ້ງຄ່າ header ບໍ່ຖືກຕ້ອງ |
| `DG0010` | ຊື່ module ຊ້ຳກັນ |
| `DG0011` | ສອງຂັ້ນຕອນ view ປະເພດດຽວກັນ |
| `DG0012` | ລຳດັບ row patch ບໍ່ຖືກຕ້ອງ |

ຜົນລັບຂອງຄຳສັ່ງໃຊ້ຄຳສັບສະຖານະອັນດຽວ: `disabled` (capability ຖືກປິດ), `not-configured` (ຂາດ handler), `invalid-*` (ID/session/plan ທີ່ບໍ່ຮູ້ຈັກ), `in-progress` (ຖື write lock ຢູ່), `stale` (ຂໍ້ມູນປ່ຽນແປງ) ແລະ `unchanged` (no-op).

## What core does not do

DOM, focus, keyboard events, IME, clipboard access, rendering, virtualization/measurement, sorting/filtering/pagination algorithms, data persistence. _ນະໂຍບາຍ (policy)_ ຂອງ Capability ຢູ່ໃນແອັບພລິເຄຊັນ; Core ເປັນເຈົ້າຂອງການ _ບັງຄັບໃຊ້ (enforcement)_ capability ສຳລັບການປ່ຽນແປງ state. `updateView` ຮັບເອົາ view ທີ່ແອັບພລິເຄຊັນຄຳນວນ ແຕ່ບໍ່ເຄີຍຄຳນວນເອງ.

## Design decisions

ຫຍໍ້ມາຈາກ ADRs ຕົ້ນສະບັບ; "open" ໝາຍຄວາມວ່າການຕັດສິນໃຈຍັງບໍ່ເປັນທີ່ສິ້ນສຸດ.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | ຕົວຕົນເຊລທີ່ໝັ້ນຄົງ `{ rowId, columnId }`, ບໍ່ເຄີຍໃຊ້ indexes | Final |
| 0002 | Transactional store ຕໍ່ instance ພ້ອມ immutable snapshots | Final |
| 0003 | Editing sessions ເປັນເຈົ້າຂອງ draft state; commit/cancel ຢ່າງຊັດເຈນ | Final |
| 0004 | Core ເປັນເຈົ້າຂອງ logic, adapters ເປັນເຈົ້າຂອງ DOM/focus/rendering | Final |
| 0005 | Core ແລະ DOM ແມ່ນແພັກເກັດສາທາລະນະ; adapters ປະກາດພວກມັນເປັນ peer dependencies | Final |
| 0006 | ຊັ້ນ Editor: per-cell slot ຕອນນີ້, floating layer ໃນພາຍຫຼັງ | **Open** |
| 0007 | TanStack Table adapter | **Deferred** |
| 0008 | ການປ້ອນຂໍ້ມູນຄີບອດທີ່ປັບມາດຕະຖານ ແລະ ການແກ້ໄຂຄຳສັ່ງໃນ core | Final |
| 0009 | ຂອບເຂດ React adapter: ໜຶ່ງ external store, ບໍ່ມີ provider | Final |
| 0010 | Virtualization ເປັນຂອງແອັບ; adapter ພຽງແຕ່ຮ້ອງຂໍ scroll + focus | Final |
| 0011 | ໂຟກັສຈິງ + roving tab index, ບໍ່ມີ `aria-activedescendant` | Final |
| 0012 | Range ຢູ່ໃນ selection snapshot ເປັນ `{ anchor, focus }` | Final |
| 0013 | ການວາງແຜນ Clipboard ໃນ core, browser events ໃນ adapter, batch writes ໂດຍແອັບ | Final |
| 0014 | ປະຫວັດອີງຕາມ Operation, ກວດສອບຂໍ້ຂັດແຍ່ງ, ໃນໜ່ວຍຄວາມຈຳເທົ່ານັ້ນ | Final |
| 0015 | Data versions ຕໍ່ເຊລ ແທນທີ່ຈະເປັນ blanket memoization | Final |
| 0016 | Dynamic data view ແບບ Atomic; ຮັກສາຕົວຕົນ, sorting/filtering ເປັນຂອງ adapter | Final |
| 0017 | ການປ່ຽນແປງທີ່ຄວບຄຸມໂດຍ Capability; ຄວາມສາມາດແກ້ໄຂຕໍ່ເຊລແກ້ໄຂກັບ view ປັດຈຸບັນ | Final |
| 0018 | Column clipboard codecs; TSV ຍັງຄົງເປັນຮູບແບບພາຍນອກພຽງອັນດຽວ | Final |

ຍັງເປີດຢູ່: `Tab` ຍັງຄົງເປັນປຸ່ມນຳທາງ grid (tradeoff ທີ່ບັນທຶກໄວ້); capabilities ການແກ້ໄຂ/ອ່ານຢ່າງດຽວ (`aria-readonly`) ຖືກພັດທະນາແລ້ວ, ໃນຂະນະທີ່ disabled-state ARIA model ແຍກຕ່າງຫາກຖືກເລື່ອນອອກໄປ.

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

ການປ່ຽນແປງເສັ້ນທາງການແຈ້ງເຕືອນຕ້ອງການ benchmark ກ່ອນ/ຫຼັງ ແລະ ການທົດສອບທີ່ພິສູດວ່າເຊລທີ່ບໍ່ກ່ຽວຂ້ອງບໍ່ໄດ້ rerender.
