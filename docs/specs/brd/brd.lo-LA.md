# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **ຜະລິດຕະພັນ:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **ແພັກເກັດສາທາລະນະຫຼັກ:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, ໃບອະນຸຍາດ MIT, ESM, `"sideEffects": false`)
- **ແພັກເກັດສ່ວນຕົວທີ່ຝັງໄວ້ (vendored):** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (ຖືກຝັງລົງໃນ `dist/vendor/{core,dom}` ຕອນ pack; ບໍ່ເຄີຍເຜີຍແຜ່ແຍກຕ່າງຫາກ)
- **ແພັກເກັດອະແດັບເຕີຮ່ວມລະດັບ:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (ເບິ່ງພາກທີ 8 ສຳລັບສະຖານະການເຜີຍແຜ່)
- **Peer Dependencies ທີ່ຈຳເປັນ:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **ພື້ນຖານ Runtime & Workspace:** Node `>=22.12.0`, `pnpm@12.14.0`, ຊອດໂຄ້ດ TypeScript ລ້ວນ (`^7.0.2`)
- **ໄລຍະວົງຈອນການປ່ອຍ:** **Phase 13 — ການກວດສອບຕົວແທນການປ່ອຍ `v1.0.0-beta.1`** (ໂໝດ prerelease ເປີດໃຊ້ຢູ່ໃນ [`.changeset/pre.json`](../../../.changeset/pre.json) ດ້ວຍ `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid ແມ່ນ **React data grid ທີ່ໃຫ້ຄວາມສຳຄັນກັບ headless ກ່ອນ ແລະ ມີຄວາມສາມາດແບບ spreadsheet**. ຕາຕະລາງເປັນເຈົ້າຂອງກົນໄກການໂຕ້ຕອບແບບ spreadsheet ທັງໝົດ—ການລະບຸຕົວຕົນເຊລຕາມຕັກກະ, ການເລືອກ, ເລຂາຄະນິດຂອງຂອບເຂດ, ວາລະການແກ້ໄຂ, ການນຳທາງດ້ວຍແປ້ນພິມ, ຄລິບບອດ, ການຕື່ມ/ແທນທີ່, ປະຫວັດ undo/redo, pipeline ແຖວ/ຖັນແບບໂມດູນ ແລະ ການຈັດດັດສະນີ virtualization—ໃນຂະນະທີ່ໂຄ້ດຂອງແອັບພລິເຄຊັນຍັງຄົງເປັນເຈົ້າຂອງຢ່າງສົມບູນຕໍ່ການດຶງ/ປ່ຽນແປງຂໍ້ມູນ, DOM markup, styling/theming ແລະ ຕົວແກ້ໄຂແບບກຳນົດເອງ.

### Key Positioning Pillars

1. **API ສາມຊັ້ນແບບຄ່ອຍເປັນຄ່ອຍໄປຈາກຈຸດເຂົ້າດຽວ (`@zealakit/datagrid-react`)**
   - **Prebuilt Components (`<DataGrid>`)**: markup ແລະ ພຶດຕິກຳພ້ອມໃຊ້ງານຜ່ານ `features` ແບບປະກາດ (ໂໝດ managed) ຫຼື `instance` ພາຍນອກ (ໂໝດ external).
   - **Base Components (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>`, ແລະອື່ນໆ)**: primitive ທີ່ບໍ່ມີ style, ສົ່ງຕໍ່ `ref` ແລະ ປະກອບເຂົ້າກັນໄດ້ ເຊິ່ງປົກປ້ອງແອັດທຣິບິວ ARIA ແລະ ຕົວຕົນທີ່ຖືກຈັດການ ໃນຂະນະທີ່ປ່ອຍ markup/styling ໃຫ້ຜູ້ໃຊ້ເປັນຜູ້ກຳນົດ.
   - **Hooks & Functions (`createDataGrid`, `useDataGrid*`, prop helpers)**: ການເຂົ້າເຖິງແບບໂປຣແກຣມໂດຍກົງ ແລະ ຜ່ານ `useSyncExternalStore` ໄປຫາສະຖານະຕາຕະລາງ, ຄຳສັ່ງ, ຂະໜາດ, ຄລິບບອດ, ປະຫວັດ, ໂມດູນແຖວ/ຖັນ, ການສົ່ງອອກ ແລະ ການບັນທຶກຮູບແບບ.
   - ທັງສາມຊັ້ນເຮັດວຽກຢູ່ເທິງ **`DataGrid` instance ດຽວກັນທຸກປະການ** ແລະ ສາມາດປະສົມໃຊ້ໃນໜ້າດຽວກັນ ຫຼື ຕາຕະລາງດຽວກັນໄດ້ໂດຍບໍ່ຕ້ອງຊ້ຳຊ້ອນສະຖານະ.

2. **ການເຊື່ອມໂຍງ `@zealakit/ui-engine` ທີ່ໜ້ອຍທີ່ສຸດ ແລະ ຕົງຈຸດ**
   - `@zealakit/ui-engine` ຖືກໃຊ້ຢ່າງເຂັ້ມງວດສຳລັບໂຄງສ້າງພື້ນຖານລະດັບໜ້າທີ່ໃຊ້ຮ່ວມກັນລະຫວ່າງອົງປະກອບ: ການປະກາດ live-region ທົ່ວໜ້າສຳລັບໂປຣແກຣມອ່ານໜ້າຈໍ (`announce`) ແລະ ການປະສານງານ stack ຂອງ Escape/overlay (`createLayer`).
   - `@zealakit/ui-engine` **ບໍ່ແມ່ນ** ລະບົບ styling, theme provider ຫຼື ຊຸດອົງປະກອບພາບສຳລັບຕາຕະລາງ.

3. **ຄວາມສະດວກໃນການໃຊ້ງານລະດັບແຖວໜ້າສຳລັບນັກພັດທະນາມະນຸດ ແລະ AI Coding Agents**
   - **ສຳລັບນັກພັດທະນາມະນຸດ:** ບໍ່ຈຳເປັນຕ້ອງ import subpath, ການອະນຸມານປະເພດ TypeScript ຕະຫຼອດການກຳນົດຖັນ ແລະ writer, ຊຸດຂໍ້ຄວາມ i18n ໃນຕົວ (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`), ແລະ ການວິນິດໄສເວລາແລ່ນໃນໂໝດ dev (ເຊັ່ນ ຄຳເຕືອນ `columns-identity-churn`).
   - **ສຳລັບ AI Coding Agents:** ຄ່າຄົງທີ່ຂອງສະຖານະທີ່ແນ່ນອນ, ລະຫັດຂໍ້ຜິດພາດທີ່ຊັດເຈນ (`DG0001`–`DG0012`), ຮູບແບບການເອີ້ນທີ່ຕ້ອງຫ້າມຢ່າງຈະແຈ້ງ ແລະ ກົດເກນຂອບເຂດທີ່ບໍ່ກຳກວມເຊິ່ງບັງຄັບໃຊ້ໂດຍ script ອັດຕະໂນມັດຂອງ repo (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| ບຸກຄະລາກອນ | ຊັ້ນເຂົ້າເຖິງຫຼັກ | ເປົ້າໝາຍ ແລະ ຄວາມສົນໃຈຫຼັກ | ຂຸມພາງທີ່ພົບເລື້ອຍ ແລະ ຂອບເຂດປ້ອງກັນ |
| --- | --- | --- | --- |
| **ນັກພັດທະນາ React ທີ່ຕ້ອງການນຳໃຊ້ໄວ / ລະດັບເລີ່ມຕົ້ນ** | Prebuilt `<DataGrid>` (ໂໝດ Managed) | ສົ່ງມອບຕາຕະລາງທີ່ແກ້ໄຂໄດ້ ຫຼື ອ່ານຢ່າງດຽວຢ່າງໄວວາ ພ້ອມການຈັດລຽງ, ການກັ່ນຕອງ, ການແບ່ງໜ້າ ຫຼື ຄລິບບອດ ໂດຍບໍ່ຕ້ອງຕໍ່ state store ດ້ວຍຕົນເອງ. | 1) ການກຳນົດ `columns` ແບບ inline ໃນທຸກໆ render ຈະກະຕຸ້ນຄຳເຕືອນ `columns-identity-churn` ຫຼັງຈາກ 3 renders—ໃຫ້ memoize `columns` ຫຼື ກຳນົດໄວ້ນອກ render.<br>2) ການປ່ຽນ `features` ຂອງຄວາມສາມາດ/ໂມດູນ (`history`, `sorting`, `filtering`, ແລະອື່ນໆ) ຫຼື `onCellsChange` ຈະສ້າງ managed instance ຄືນໃໝ່.<br>3) ການຄາດຫວັງ CSS themes ໃນຕົວ—markup/styles ຍັງຄົງເປັນຂອງແອັບ.<br>4) ການເປີດ `cut`/`paste`/`history`/`fillHandle` ໂດຍບໍ່ສົ່ງ `onCellsChange` ຈະປິດການຂຽນເປັນຊຸດແບບງຽບໆ. |
| **ນັກພັດທະນາຂັ້ນສູງ / UI ແບບກຳນົດເອງ** | Base Components (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | ສ້າງຮູບແບບຕາຕະລາງແບບກຳນົດເອງ, ຕົວແກ້ໄຂສະເພາະ (ລວມທັງ portals/popovers), toolbar ພາຍນອກ, ຊ່ອງ frozen/sticky ຫຼື virtualizer ກຳນົດເອງທີ່ໃຊ້ store ດຽວກັນ. | 1) ການສ້າງ `createDataGrid(...)` ພາຍໃນ render—ໃຫ້ສ້າງນອກ render ຫຼື ໃນ initializer ທີ່ໝັ້ນຄົງ.<br>2) ການອາໄສ blur/unmount ເພື່ອບັນທຶກການແກ້ໄຂອັດຕະໂນມັດ—commit/cancel ຕ້ອງເອີ້ນຢ່າງຊັດເຈນ.<br>3) ການເອີ້ນ `useDataGridState` ພາຍໃນແຕ່ລະເຊລແທນທີ່ຈະເປັນ `useDataGridCell` ຕໍ່ເຊລ ຈະເຮັດໃຫ້ທັງຕາຕະລາງ rerender. |
| **AI Coding Agent** | ທັງ 3 ຊັ້ນ (ເຄົາລົບຂອບເຂດ `core → dom → react`) | ສ້າງການເຊື່ອມໂຍງທີ່ຖືກຕ້ອງ, ປອດໄພຕໍ່ປະເພດຂໍ້ມູນ ແລະ ເຂົ້າເຖິງໄດ້ໂດຍບໍ່ລະເມີດຂໍ້ກຳນົດ Core/Adapter ຫຼື ນຳເຂົ້າ anti-pattern. | ປະຕິບັດຕາມສັນຍາຂໍ້ກຳນົດ ແລະ ຮູບແບບທີ່ຕ້ອງຫ້າມຢ່າງຊັດເຈນໃນພາກທີ 3.3. |

### 3.2 Primary Business Workflows

1. **ຕາຕະລາງ CRUD ສຳລັບການບໍລິຫານ ແລະ ການປະຕິບັດງານ**
   - ຖັນທີ່ກຳນົດປະເພດ (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), ສິດການແກ້ໄຂຕໍ່ເຊລ (`isCellEditable`), ການກວດສອບຟິວແບບ sync/async (`validate`), ວົງຈອນຊີວິດ commit/cancel ທີ່ຊັດເຈນ, ການເລືອກແຖວດ້ວຍ checkbox (ໂມດູນ `rows` ພ້ອມໂໝດຍົກເວັ້ນ O(1) ເມື່ອເລືອກທັງໝົດ), ແລະ ການວາງແຜນເພີ່ມ/ລຶບ/ເຮັດຊ້ຳ/ຈັດລຽງແຖວໃໝ່ຜ່ານ `commitRowChanges`.
2. **Spreadsheet ແລະ ການປ້ອນຂໍ້ມູນຈຳນວນຫຼາຍ**
   - ການເລືອກເຊລດຽວ ແລະ ຂອບເຂດສີ່ຫຼ່ຽມ `{ anchor, focus }` (`Shift+Arrow`, `Shift+Click`, ການລາກຕົວຊີ້ພ້ອມທາງເລືອກ `useDataGridAutoScroll`, `Shift+Space` ແຖວ, `Ctrl/Cmd+Space` ຖັນ, `Ctrl/Cmd+A` ທັງໝົດ).
   - ການສຳເນົາ/ຕັດ/ວາງຄລິບບອດຂອງບຣາວເຊີຜ່ານ TSV ແລະ ການແຍກ/ຈັດຮູບແບບ HTML `<table>` ທີ່ບໍ່ໃຊ້ DOM, ການວາງແບບປູກະເບື້ອງ (`fill: "tile"`), ການປ້ອງກັນການແຊກສູດ (`formulaGuard`, ຄ່າເລີ່ມຕົ້ນ `"prefix-quote"` ໃນ Prebuilt), ຕົວຈັບລາກເພື່ອຕື່ມ (`"copy" | "series"`), ການຂຽນເປັນກຸ່ມ (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` ເພື່ອບັນທຶກໃສ່ຂອບເຂດ, undo/redo ທີ່ມີການກວດສອບຂໍ້ຂັດແຍ່ງ (ຂີດຈຳກັດເລີ່ມຕົ້ນ `100`), ແລະ ການຈັດການການພິມແບບປະສົມ IME/Telex ທີ່ປອດໄພ (`isComposing` + `keyCode === 229`).
3. **ຕາຕະລາງຂໍ້ມູນ Server-Side ທີ່ມີ Block Cache**
   - ແຄຊ໌ບລັອກ `data-source` ພ້ອມການຂັບໄລ່ແບບ LRU (ບໍ່ເຄີຍຂັບໄລ່ບລັອກຂອງແຖວທີ່ກຳລັງໃຊ້ງານ ຫຼື ກຳລັງແກ້ໄຂ), ການຍົກເລີກດ້ວຍ `AbortSignal` ເມື່ອປ່ຽນການຈັດລຽງ/ການກັ່ນຕອງ, ການຖິ້ມການຕອບສະໜອງທີ່ເກົ່າແລ້ວ, ແຖວຕົວແທນທີ່ນຳທາງໄດ້ແຕ່ແກ້ໄຂບໍ່ໄດ້ (`{ kind: "placeholder", index }`), hooks ສະຖານະການໂຫຼດ/ການຂຽນທີ່ຄ້າງຢູ່ (`useDataGridLoading`, `useDataGridPendingWrites`), ແລະ ຊັ້ນຂຽນທັບ `"optimistic"` ທາງເລືອກທີ່ບັນທຶກລົງປະຫວັດພາຍຫຼັງທີ່ເຊີບເວີຢືນຢັນແລ້ວເທົ່ານັ້ນ.
4. **ມຸມມອງແບບລຳດັບຊັ້ນ, ຈັດກຸ່ມ ແລະ Master-Detail**
   - ໂມດູນ `tree` (`getParentId`, `flattenSubRows`, ໂໝດກັ່ນຕອງ `keep-ancestors`/`leaf-only`, ແອັດທຣິບິວ ARIA `treegrid`).
   - ໂມດູນ `grouping` (ການຈັດກຸ່ມຫຼາຍຖັນ, ຟັງຊັນລວມໃນຕົວ `sum`/`avg`/`min`/`max`/`count`/`countDistinct` ຫຼື ຟັງຊັນລວມແບບກຳນົດເອງ, ທ້າຍກຸ່ມທາງເລືອກ, `GroupRowId` ສັງເຄາະ).
   - ແຜງຂະຫຍາຍ `rowDetail` ແລະ `pinnedRows` ທີ່ປັກໝຸດດ້ານເທິງ/ດ້ານລຸ່ມ.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **ຢ່າ** import `@zealakit/datagrid` ຫຼື `@zealakit/datagrid-dom` ໂດຍກົງໃນໂຄ້ດຜູ້ໃຊ້/ແອັບພລິເຄຊັນ; ໃຫ້ import ຈາກ `@zealakit/datagrid-react` ເທົ່ານັ້ນ.
- **ຢ່າ** ປ່ຽນແປງແຖວຕົ້ນສະບັບພາຍໃນຮ່າງຕົວແກ້ໄຂ; ຮ່າງຈະຢູ່ໃນວາລະການແກ້ໄຂ Core ເທົ່ານັ້ນຈົນກວ່າ `commitEdit` / `commitCellChanges` ຈະສຳເລັດ.
- **ຢ່າ** ສົ່ງທັງ `instance` ແລະ managed props (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) ໃຫ້ `<DataGrid>` ພ້ອມກັນ (ຈະໂຍນຂໍ້ຜິດພາດແບບ synchronous ໃນ `packages/react/src/components/prebuilt/data-grid.tsx`).
- **ຢ່າ** ລວມໂມດູນ `grouping` ແລະ `tree` ເຂົ້າກັນໃນຕາຕະລາງດຽວກັນ (ທັງສອງລົງທະບຽນຂັ້ນຕອນ view `group` ແລະ ໂຍນ `DG0011`).
- **ຢ່າ** ເອີ້ນ `updateView({ columns })` ເມື່ອໃຊ້ `dataSource` ຂອງເຊີບເວີ (ຈະເຮັດໃຫ້ server accessors ທີ່ຫໍ່ໄວ້ຕົກຫຼົ່ນ).
- **ຢ່າ** ອອກຄຳສັ່ງເລືອກ/ຂອບເຂດ/ແກ້ໄຂ/ມຸມມອງ/ຄວາມສາມາດພາຍໃນຮອບການແຈ້ງເຕືອນ store ແບບ synchronous (`DG0004`, ຍົກເວັ້ນຄຳສັ່ງເລືອກແບບ re-entrant ທີ່ຖືກເລື່ອນໄວ້).
- **ຢ່າ** ປ່ຽນການເລືອກ ຫຼື ຂອບເຂດໃນຂະນະທີ່ວາລະການແກ້ໄຂກຳລັງເປີດໃຊ້ງານຢູ່ (`DG0005`).

---

## 4. Functional Requirements

| ຂົງເຂດ | ສະຫຼຸບຄວາມຕ້ອງການ | ການຈັດຕັ້ງປະຕິບັດ / API ຕົວຈິງ |
| --- | --- | --- |
| **ຕົວຕົນຕາມຕັກກະ** | ທຸກເຊລຖືກລະບຸທີ່ຢູ່ດ້ວຍ `{ rowId, columnId }` ທີ່ໄດ້ຈາກ `getRowId` ແລະ ID ຂອງຖັນ, ບໍ່ເຄີຍໃຊ້ດັດສະນີອາເຣ. ID ແຖວ/ຖັນທີ່ຊ້ຳກັນຕ້ອງລົ້ມເຫຼວແບບປະລໍາມະນູ (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **ການເລືອກ ແລະ ຂອບເຂດ** | ເຊລທີ່ໃຊ້ງານດຽວ, ເຊລທີ່ຖືກເລືອກດຽວ ແລະ ຂອບເຂດ `{ anchor, focus }` ດຽວ; ຄວບຄຸມດ້ວຍຄວາມສາມາດ (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, ລາກຕົວຊີ້, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **ວົງຈອນຊີວິດການແກ້ໄຂ** | ຮ່າງແຍກການປ້ອນຂໍ້ມູນທີ່ຍັງບໍ່ໄດ້ບັນທຶກ (ຄວາມເທົ່າທຽມ `Object.is`); ການກວດສອບເກີດຂຶ້ນກ່ອນການບັນທຶກ; ບໍ່ບັນທຶກອັດຕະໂນມັດເມື່ອ blur/unmount/scroll; ຜົນການກວດສອບ/ບັນທຶກແບບ async ຖືກປົກປ້ອງໂດຍ session ID, draft revision ແລະ `AbortSignal`. ການ unmount/remount ຈາກ virtualization ຈະຮັກສາວາລະ ແລະ ກູ້ຄືນໂຟກັສຕົວແກ້ໄຂ. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **ຄວາມສາມາດ ແລະ ສິດອະນຸຍາດ** | ການຄວບຄຸມລະດັບຕາຕະລາງ (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) ແລະ ຕໍ່ເຊລ (`isCellEditable`). ອັບເດດເວລາແລ່ນຜ່ານ `setCapabilities` / `setCellEditabilityResolver`; ການປິດ `editable` ຈະຍົກເລີກການແກ້ໄຂທີ່ກຳລັງເປີດຢູ່; ເປົ້າໝາຍອ່ານຢ່າງດຽວຈະສົ່ງ `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Pipeline ຮູບແບບແຖວ ແລະ ຖັນ** | ລຳດັບຂັ້ນຕອນມາດຕະຖານ: `filter → sort → group → paginate` (+ ຂັ້ນຕອນ `pin` ສຸດທ້າຍໃນ `rows`). ແຖວທີ່ກຳລັງແກ້ໄຂຈະຖືກປັກໝຸດໄວ້ກັບທີ່ຈົນກວ່າການແກ້ໄຂຈະສິ້ນສຸດ (`deferReorderWhileEditing`, ຄ່າເລີ່ມຕົ້ນ `true`). ໂມດູນຖັນຈັດການການສະແດງຜົນ, ລຳດັບ, ການປັກໝຸດຊ້າຍ/ຂວາ, ກຸ່ມຫົວຂໍ້ຫຼາຍລະດັບ ແລະ ຄວາມກວ້າງ `flex` (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **ຄລິບບອດ, ການຕື່ມ ແລະ ປະຫວັດ** | ຄລິບບອດ TSV + HTML `<table>`, ການວາງແບບປູກະເບື້ອງ, `clipboardCodec` ຕໍ່ຖັນ, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), ຕົວຈັບການຕື່ມ (`"copy" \| "series"`), ການຂຽນເປັນກຸ່ມ (`transaction`/`fill`/`replace`), ແລະ undo/redo ໃນໜ່ວຍຄວາມຈຳທີ່ກວດສອບຂໍ້ຂັດແຍ່ງ (ຂີດຈຳກັດເລີ່ມຕົ້ນ `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Virtualization** | ດັດສະນີຂະໜາດຕົ້ນໄມ້ Fenwick ເທິງ Core sizing (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt ເປີດໃຊ້ virtualization ແຖວອັດຕະໂນມັດເມື່ອ `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`), ດ້ວຍຄວາມສູງ viewport ເລີ່ມຕົ້ນ `480px` ແລະ overscan `5` ແຖວ. | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Serialization & Interop** | ການສົ່ງອອກ CSV ຕາມ RFC 4180, ການສົ່ງອອກ CSV ເປັນສ່ວນ (async-generator/chunked ເທິງບລັອກເຊີບເວີ), ການນຳເຂົ້າ CSV ຜ່ານ `pasteText`, ມາຕຣິກສ໌ສົ່ງອອກ (`getDataGridExportMatrix`), ຮູບແບບ/HTML ສຳລັບພິມ (`printDataGrid`), ການບັນທຶກຮູບແບບທີ່ຜ່ານການກັ່ນຕອງ (`sanitizeLayoutState` + `useDataGridLayoutState`), ແລະ ການເຊື່ອມຕໍ່ກັບ TanStack Table (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **ການເຂົ້າເຖິງ ແລະ i18n** | ໂຟກັສ DOM ຕົວຈິງ + roving `tabIndex` (ບໍ່ໃຊ້ `aria-activedescendant`), ຄ່າສຳຮອງ `tabIndex=-1` ຂອງ container, ການກັບທິດປຸ່ມລູກສອນແນວນອນ RTL (`direction: "auto"`), `tabBehavior` (`"navigate"` ເລີ່ມຕົ້ນທຽບກັບ `"exit"`), ການປະກາດ live-region & stack ຊັ້ນຂອງ `@zealakit/ui-engine`, ແລະ ຊຸດຂໍ້ຄວາມ Prebuilt EN/VI/zh-CN. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **ປະສິດທິພາບການ Render ແລະ ອັລກໍຣິທຶມ**
   - ການຕິດຕາມລະດັບເຊລຜ່ານ `useSyncExternalStore` + `subscribeCell`: ການແກ້ໄຂຂໍ້ມູນເຊລດຽວ, ການວາງ, ການຕັດ ແລະ ການຍົກເລີກຈະ rerender ສະເພາະເຊລທີ່ໄດ້ຮັບຜົນກະທົບ; ການອັບເດດສະເພາະຮ່າງຈະບໍ່ rerender ເຊລທີ່ບໍ່ໄດ້ແກ້ໄຂ.
   - ການທຽບຄວາມແຕກຕ່າງຂອງຂອບເຂດດ້ວຍ bit-flag (`inRange`, `isAnchor`, `edges`) ແລ່ນໃນ `O(min(observed, changed region))`.
   - `updateView({ rows })` ແລະ `patchRows` ໃຊ້ເສັ້ນທາງໄວ `O(replaced rows)` ເມື່ອຄວາມຍາວ, ID ແລະ ລຳດັບກົງກັນ.
   - ການສຳເນົາ/ຕັດ/ວາງຄລິບບອດບັງຄັບໃຊ້ `maxCells` (ຄ່າເລີ່ມຕົ້ນ `100,000`) ຕັ້ງແຕ່ຕົ້ນ; ການກວດສອບຕໍ່ເຊລເມື່ອວາງໃຊ້ການເຮັດວຽກພ້ອມກັນທີ່ມີຂອບເຂດ (`pasteValidationConcurrency`, ຄ່າເລີ່ມຕົ້ນ `16`).
2. **ຂະໜາດ Bundle & Tree-Shaking**
   - ຂະໜາດ gzip ລວມຂອງທຸກໄຟລ໌ `.js` ໃນ `packages/{core,dom,react}/dist` ຕ້ອງຢູ່ພາຍໃນ **`170,890` bytes gzip ± 2%** (ສູງສຸດ **`174,307` bytes** ຕາມ `scripts/size-budget.json` ແລະ `scripts/check-size.ts`).
   - ແພັກເກັດຕ້ອງຮັກສາ `"sideEffects": false` ແລະ ຜ່ານການກວດສອບ tree-shaking ຂອງ Vite production bundle ສຳລັບ Hooks-only, Base-only, Prebuilt-only ແລະ Mixed-API (`scripts/validate-tree-shaking.ts`).
3. **ຄວາມປອດໄພ ແລະ ຂອບເຂດ DOM ທີ່ປອດໄພ**
   - ຂໍ້ຄວາມຕາຕະລາງທີ່ສຳເນົາ/ຕັດຮອງຮັບ `formulaGuard` (Prebuilt ໃຊ້ `"prefix-quote"` ເປັນຄ່າເລີ່ມຕົ້ນ) ເພື່ອເຮັດໃຫ້ຕົວອັກສອນນຳໜ້າ `=`, `+`, `-`, `@`, `\t`, `\r` ໃນຄ່າສະຕຣິງເປັນກາງ ໃນຂະນະທີ່ຮັກສາປະເພດຕົວເລກໄວ້.
   - ສູນຈຸດອ່ອນ HTML injection ໃນ `packages/` ແລະ `examples/`: `scripts/check-html-sinks.ts` ບລັອກ `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` ແລະ `style.cssText`.
   - ຂໍ້ຄວາມ `GridError` / `GridRangeError` ບໍ່ເຄີຍຝັງ ID ແຖວ ຫຼື ID ຖັນ (`details` ຈະຖື ID ທີ່ມີໂຄງສ້າງ).
   - `sanitizeLayoutState` ບໍ່ເຄີຍໂຍນຂໍ້ຜິດພາດເທິງ JSON ທີ່ບໍ່ໜ້າເຊື່ອຖື, ຕັດຄີ prototype-pollution (`__proto__`) ອອກ ແລະ ຈຳກັດຂະໜາດ payload ຂອງຮູບແບບ.
4. **ສະຖາປັດຕະຍະກຳ, ການແຍກສ່ວນ ແລະ ຄວາມສາມາດໃນການພົກພາ**
   - Domain DAG ທີ່ເຂັ້ມງວດບັງຄັບໃຊ້ໂດຍ `scripts/check-domains.ts`.
   - ການແຍກສ່ວນຂ້າມອົງປະກອບ (Rule X36) ບັງຄັບໃຊ້ໂດຍ `scripts/check-isolation.mjs` (ບໍ່ມີການອ້າງອີງເຖິງອົງປະກອບ `@zealakit/*` ຮ່ວມລະດັບນອກຈາກ `@zealakit/ui-engine`).
   - ການຮົ່ວໄຫຼຂອງເສັ້ນທາງ workspace ພາຍໃນຖືກບລັອກໂດຍ `scripts/check-internal-leak.ts`.
   - ຊື່ໄຟລ໌ຊອດໂຄ້ດແບບ kebab-case ບັງຄັບໃຊ້ໂດຍ `scripts/check-file-names.ts`.
   - Peer dependencies ພາຍນອກ (`react`, `react-dom`, `@zealakit/ui-engine`) ຕ້ອງບໍ່ຖືກ bundle ເຂົ້າໃນ `dist/` ຢ່າງເດັດຂາດ.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| ໃນຂອບເຂດ (`v1.0.0-beta.1`) | ເລື່ອນອອກໄປຢ່າງຊັດເຈນ / ນອກຂອບເຂດ |
| --- | --- |
| API ສາທາລະນະສາມຊັ້ນ `@zealakit/datagrid-react` + `core` & `dom` ທີ່ vendored | ການເຜີຍແຜ່ `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (ຕາມ `AGENTS.md` / `.changeset/README.md`; ເບິ່ງພາກທີ 8) |
| ຄລິບບອດ TSV + ຊຸດຍ່ອຍ HTML `<table>` ທີ່ບໍ່ໃຊ້ DOM (`parseClipboardHtml` / `serializeClipboardHtml`) | ຮູບແບບຄລິບບອດ binary/XML ສະເພາະ Rich/Excel; ຕົວຂຽນໄຟລ໌ XLSX ໃນຕົວ (ແອັບໃຊ້ `getDataGridExportMatrix`) |
| ຂອບເຂດສີ່ຫຼ່ຽມດຽວ `{ anchor, focus }` | ການເລືອກຫຼາຍຂອບເຂດ / ຂອບເຂດທີ່ບໍ່ຕໍ່ເນື່ອງ |
| ປະຫວັດການດຳເນີນງານໃນໜ່ວຍຄວາມຈຳ (ຂີດຈຳກັດ `100`), ກວດສອບຂໍ້ຂັດແຍ່ງ | ປະຫວັດແບບຮ່ວມມື, ຖາວອນ ຫຼື time-travel |
| ຊ່ອງ `DataGridEditor` ຕໍ່ເຊລ + ການເຊື່ອມໂຍງ `createLayer` | ການຕັດສິນໃຈສຸດທ້າຍກ່ຽວກັບຕຳແໜ່ງຊັ້ນຕົວແກ້ໄຂລອຍ (ADR 0006 ຍັງຄົງ Open) |
| ຮູບແບບສິດການແກ້ໄຂ ແລະ ຄວາມສາມາດ (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | ຮູບແບບຄວາມສາມາດ ARIA ສຳລັບສະຖານະ `disabled` ແຍກຕ່າງຫາກ |
| ຕົວຊ່ວຍເຊື່ອມຕໍ່ `fromTanStackTable` | ອະແດັບເຕີ TanStack Table ສະເພາະເຕັມຮູບແບບ (ADR 0007 Deferred) |
| ໂມດູນ `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, ການຈັດລຽງກຸ່ມຕາມຄ່າລວມ, ທ້າຍກຸ່ມແບບປັກໝຸດ, ການໂດດໄປຫາເຊລທີ່ບໍ່ຫວ່າງໂດຍອີງໃສ່ຂໍ້ມູນ |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

ການກວດສອບທັງໝົດໃນ [`package.json`](../../../package.json) ຢູ່ຮາກຕ້ອງຜ່ານກ່ອນການປ່ອຍ:
1. **`pnpm check`**: ແລ່ນ `pnpm build`, `pnpm typecheck`, `pnpm test` (ຊຸດທົດສອບ unit/jsdom ຂອງ Vitest), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` ທຽບກັບ `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` ແລະ `pnpm check:file-names`.
2. **ປະຕູ RC ເພີ່ມເຕີມ**: `pnpm validate:tree-shaking` (ການກວດສອບ Vite DCE), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (ມາຕຣິກສ໌ຄວາມເຂົ້າກັນໄດ້ຂອງ React/TypeScript), `pnpm bench` (benchmark ຂອງ core + React) ແລະ `pnpm release:check` (ການກວດສອບ tarball & manifest ໃນ `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **ມາຕຣິກສ໌ໂປຣແກຣມອ່ານໜ້າຈໍ ແລະ IME ດ້ວຍມືຍັງບໍ່ໄດ້ແລ່ນ:** [`docs/specs/a11y-matrix/a11y-matrix.lo-LA.md`](../a11y-matrix/a11y-matrix.lo-LA.md) ລາຍງານສະຖານະການຂອງ NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack ແລະ Safari/Firefox CJK + ພາສາຫວຽດນາມ Telex IME ດ້ວຍສະຖານະ `not run`.
- **ມາຕຣິກສ໌ Hydration ຍັງບໍ່ສົມບູນ:** [`README.md`](../../../README.md) ຢູ່ຮາກບັນທຶກວ່າ ມາຕຣິກສ໌ໂປຣແກຣມອ່ານໜ້າຈໍດ້ວຍມື ແລະ SSR hydration ຍັງບໍ່ສົມບູນສຳລັບ `v1.0.0-beta.1`.
- **ການທົດສອບບຣາວເຊີທີ່ຈຳກັດສະເພາະ Chrome:** `packages/react/tests/browser/grid.browser.test.tsx:91` ໃຊ້ `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **ການແລກປ່ຽນຂອງແປ້ນພິມ ແລະ ຕົວຊີ້:** `Tab`/`Shift+Tab` ຈະຖືກຈຳກັດໄວ້ພາຍໃນຕາຕະລາງຕາມຄ່າເລີ່ມຕົ້ນ (`tabBehavior: "exit"` ເປັນທາງເລືອກ); ການເລື່ອນອັດຕະໂນມັດເມື່ອລາກຕົວຊີ້ເປັນທາງເລືອກຜ່ານ `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

ຄວາມບໍ່ກົງກັນຕໍ່ໄປນີ້ໄດ້ຖືກພົບເຫັນໃນລະຫວ່າງການກວດສອບເບື້ອງຕົ້ນ ແລະ **ໄດ້ຮັບການແກ້ໄຂແລ້ວ** (ນະໂຍບາຍຫຼາຍອະແດັບເຕີ `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` ທຽບກັບ `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` ຈະລົ້ມເຫຼວຖ້າແພັກເກັດໃດໜຶ່ງລະບຸ `@zealakit/ui-engine` ໃນ `peerDependencies`, ເຊິ່ງຂັດແຍ້ງໂດຍກົງກັບ `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` ແລະ `scripts/validate-package.ts:206-210` (ທີ່ຕ້ອງການ `@zealakit/ui-engine` ໃນ `peerDependencies`). ນອກຈາກນັ້ນ, `packages/vue`, `packages/svelte` ແລະ `packages/vanilla` import `@zealakit/ui-engine` ໃນ `src/` ແຕ່ລະບຸໄວ້ສະເພາະໃນ `devDependencies`, ບໍ່ແມ່ນ `peerDependencies`.
2. **`scripts/check-engine-usage.ts` ຕ້ອງການ `@zealakit/ui-engine` ໃນ `packages/dom/src`**: `scripts/check-engine-usage.ts:5` ລວມ `"dom"` ໃນ `REQUIRED_PACKAGES`, ແຕ່ `packages/dom/src` ບໍ່ມີການ import `@zealakit/ui-engine` ເລີຍ.
3. **ສະຖານະການເຜີຍແຜ່ຂອງອະແດັບເຕີ Vue / Svelte / Vanilla**: `AGENTS.md` (ແຖວ 24, 31, 61) ແລະ `.changeset/README.md` ລະບຸວ່າສະເພາະ `@zealakit/datagrid-react` ເທົ່ານັ້ນທີ່ເຜີຍແຜ່ໄດ້ ໃນຂະນະທີ່ Vue/Svelte ເປັນສ່ວນຕົວ/ບໍ່ເຜີຍແຜ່, ແຕ່ `packages/{vue,svelte,vanilla}/package.json` ຕັ້ງ `"private": false`, `"version": "1.0.0-beta.1"` ແລະ `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` ຢືນຢັນວ່າ Vue ແລະ Svelte ຕ້ອງເຜີຍແຜ່ໄດ້; `scripts/publish.ts:8-13` ຫຸ້ມຫໍ່/ເຜີຍແຜ່ທັງສີ່ອະແດັບເຕີ; ແລະ `artifacts/` ມີ tarballs `1.0.0-beta.1.tgz` ສຳລັບທັງສີ່.
4. **ພາກ "Scope and limitations" ໃນ `README.md` ຢູ່ຮາກຫຼ້າຫຼັງກວ່າຄຸນສົມບັດທີ່ພັດທະນາແລ້ວ**: `README.md:115-118` ລະບຸວ່າບໍ່ມີການຈັດລຽງ, ການກັ່ນຕອງ, ການແບ່ງໜ້າ, virtualizer, HTML ຄລິບບອດ ຫຼື ຕົວຈັບການຕື່ມໃນຕົວ, ໃນຂະນະທີ່ທັງໝົດເຫຼົ່ານີ້ຖືກພັດທະນາ ແລະ export ໃນ `packages/react/src/index.ts` ແລ້ວ.
5. **ລະຫັດຂໍ້ຜິດພາດ `DG0012` ຂາດຫາຍໄປຈາກ `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` ກຳນົດ `DG0012` (ລຳດັບ patch ແຖວບໍ່ຖືກຕ້ອງ, ຖືກໂຍນໃນ `packages/core/src/view/row-patch.ts:56,63`), ແຕ່ `packages/core/README.md:375-387` ຢຸດຢູ່ທີ່ `DG0011`.
6. **ຕາຕະລາງໂມດູນໃນ `packages/core/README.md` ຍັງບໍ່ຄົບຖ້ວນ**: `packages/core/README.md:32-45` ອະທິບາຍ 12 ໂຟລເດີໂດເມນ ແລະ ລະເວັ້ນ 6 ໂຟລເດີທີ່ໃຊ້ງານຢູ່ (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) ທີ່ມີຢູ່ໃນ `packages/core/src/`, `packages/core/package.json` ແລະ `scripts/check-domains.ts`.
7. **ຖ້ອຍຄຳກ່ຽວກັບຮູບແບບຄວາມສາມາດໃນ `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` ແລະ `packages/core/README.md:425-426` ລະບຸວ່າບໍ່ມີຮູບແບບຄວາມສາມາດ disabled/read-only, ໃນຂະນະທີ່ `capabilities`, `isCellEditable`, `setCapabilities` ແລະ `aria-readonly` ຖືກພັດທະນາ ແລະ ບັນທຶກໄວ້ໃນ `packages/core/README.md:77-119` ແລະ `packages/react/CHANGELOG.md:38-45` (ຂາດພຽງແຕ່ຮູບແບບສະຖານະ/ARIA `disabled` ແຍກຕ່າງຫາກ).
8. **Prop alias `grid` ທີ່ເລີກໃຊ້ແລ້ວໃນ Prebuilt `DataGrid`**: `AGENTS.md:161-163` ກ່າວເຖິງ alias `grid` ທີ່ເລີກໃຊ້ແລ້ວໃນ `DataGrid`, ແຕ່ `packages/react/src/components/prebuilt/data-grid.tsx` ແລະ `props-types.ts` ຮັບສະເພາະ `instance` ເທົ່ານັ້ນ.
