# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid (**Zealagrid**) ແມ່ນຕາຕະລາງຂໍ້ມູນ **headless-first ທີ່ຮອງຮັບການໂຕ້ຕອບແບບ spreadsheet** ເຊິ່ງສ້າງຂຶ້ນບົນ engine ຫຼັກທີ່ເປັນອິດສະຫຼະຈາກ framework. ມັນມີການນຳທາງດ້ວຍແປ້ນພິມ, ການເລືອກ cell ແລະ range, ການແກ້ໄຂແບບ inline ພ້ອມການກວດສອບແບບ async, clipboard TSV/HTML, ປະຫວັດ undo/redo, fill handle, ການຈັດລຽງ, ການກັ່ນຕອງ, ການຄົ້ນຫາ, ການຈັດກຸ່ມ, ແຖວແບບຕົ້ນໄມ້ (tree), ການແບ່ງໜ້າ (pagination), virtualization, ການປັບຂະໜາດຖັນ/ແຖວ ແລະ ການສົ່ງອອກ CSV/layout — ໂດຍທີ່ຂໍ້ມູນ, markup, editor ແລະ style ເປັນຂອງແອັບພລິເຄຊັນ 100%.

ສະຖານະ: **`1.0.0-beta.4` — ລຸ້ນທົດສອບ beta; API ອາດມີການປ່ຽນແປງຈົນກວ່າຈະເຖິງ `1.0.0`.**

> **Note**
> `@zealakit/datagrid` ແລະ adapter ຂອງມັນ (`react`, `vue`, `svelte`, `vanilla`) ບໍ່ມີ CSS theme ທີ່ບັງຄັບ ແລະ ບໍ່ເຄີຍແກ້ໄຂ array `rows` ຂອງທ່ານໂດຍກົງ. ຕິດຕັ້ງ `@zealakit/datagrid`, adapter ຂອງ framework ທ່ານ ແລະ `@zealakit/ui-engine`.

## Packages (`v1.0.0-beta.4`)

ຕິດຕັ້ງ `@zealakit/datagrid` ສຳລັບການໃຊ້ງານ headless core ຫຼື ຕິດຕັ້ງ adapter ຂອງ framework ທ່ານພ້ອມກັບ `@zealakit/datagrid` ແລະ `@zealakit/ui-engine` (ໃຊ້ສະເພາະສຳລັບການປະກາດ live-region ເພື່ອການເຂົ້າເຖິງ ແລະ ການຈັດການ overlay/Escape stack — ບໍ່ມີ styling):

| ແພັກເກັດ | Stack | ການຕິດຕັ້ງ | ຄູ່ມື & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

ທຸກໆ framework adapter ໃຫ້ບໍລິການ 3 ລະດັບດຽວກັນເທິງ engine instance ດຽວທີ່ໃຊ້ຮ່ວມກັນ:

| ລະດັບ API | ເໝາະສຳລັບ |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | ຕາຕະລາງທີ່ພ້ອມໃຊ້ໃນ 60 ວິນາທີພ້ອມຄ່າເລີ່ມຕົ້ນທີ່ເໝາະສົມ ແລະ feature flags. |
| **2. Base `<Grid*>` Components** | ການຄວບຄຸມ markup, styling (Tailwind, shadcn/ui, CSS) ແລະ custom editor ຢ່າງເຕັມຮູບແບບ. |
| **3. Hooks / Composables / Runes / Imperative** | ການຕິດຕາມ state ໂດຍກົງ, toolbar ແບບກຳນົດເອງ ແລະ ການເຊື່ອມຕໍ່ແບບ headless. |

## 60-Second Quick Start (React)

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

```tsx
import { useCallback, useMemo, useState } from "react";
import { DataGrid } from "@zealakit/datagrid-react";
import type { DataGridCellChange, DataGridColumns } from "@zealakit/datagrid-react";

type Person = { id: number; name: string; role: string };

const INITIAL_ROWS: Person[] = [
  { id: 1, name: "Ada Lovelace", role: "Engineer" },
  { id: 2, name: "Grace Hopper", role: "Admiral" },
];

const COLUMNS = [
  { id: "name", header: "Name", accessorKey: "name", type: "text", editable: true },
  { id: "role", header: "Role", accessorKey: "role", type: "text", editable: true },
] satisfies DataGridColumns<Person>;

export function PeopleGrid() {
  const [rows, setRows] = useState(INITIAL_ROWS);
  const getRowId = useCallback((row: Person) => row.id, []);
  const features = useMemo(() => ({ editing: true, sorting: true, history: true }), []);

  const handleCellChange = useCallback((change: DataGridCellChange<Person, number, unknown>) => {
    setRows((current) =>
      current.map((row) =>
        row.id === change.cell.rowId
          ? { ...row, [change.cell.columnId]: String(change.value ?? "") }
          : row,
      ),
    );
  }, []);

  return (
    <DataGrid
      rows={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      onCellChange={handleCellChange}
      features={features}
      aria-label="People"
    />
  );
}
```

ກຳລັງຊອກຫາ Vue, Svelte ຫຼື Vanilla DOM ບໍ? ໄປທີ່ [`docs/packages/vue/overview.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md), [`docs/packages/svelte/overview.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md) ຫຼື [`docs/packages/vanilla/overview.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md).

## Key Concepts

- **ຕົວລະບຸ cell ທີ່ໝັ້ນຄົງ:** ທຸກ cell ແມ່ນ `{ rowId, columnId }` ທີ່ໄດ້ຈາກ `getRowId` ແລະ ID ຖັນ — ບໍ່ເຄີຍໃຊ້ array index.
- **ໜຶ່ງ grid instance:** ມີ active cell, selection range ແລະ editing session ໄດ້ສູງສຸດໜຶ່ງອັນຕໍ່ instance. Prebuilt, Base ແລະ hook/composable UI ທັງໝົດໃຊ້ instance ດຽວກັນ.
- **Draft ບໍ່ແມ່ນຂໍ້ມູນຈິງ:** ການແກ້ໄຂຈະເກັບ `initialValue` ແລະ `draftValue` ໄວ້ໃນ session. ຂໍ້ມູນແຖວຂອງທ່ານຈະອັບເດດເມື່ອ `onCellChange` ຫຼື `onCellsChange` commit ເທົ່ານັ້ນ.
- **ການແກ້ໄຂແບບຊັດເຈນ:** ການກວດສອບ sync/async ຈະເຮັດວຽກກ່ອນການ commit (ຮອງຮັບການຍົກເລີກດ້ວຍ `AbortSignal`). Grid ຈະບໍ່ commit ແບບງຽບໆເມື່ອ blur, unmount ຫຼື scroll.
- **ຂໍ້ມູນ ແລະ style ເປັນຂອງແອັບ:** Grid ບໍ່ເຄີຍແກ້ໄຂ `rows` ຂອງທ່ານ ແລະ ບໍ່ມີ CSS theme ທີ່ບັງຄັບ.
- **Pipeline ແບບ modular ໃນຕົວ:** ເປີດໃຊ້ `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`, server block cache `dataSource`, Fenwick `virtualization`, `clipboard`, `history`, `fillHandle` ແລະ ການສົ່ງອອກ CSV/layout ຕາມຄວາມຕ້ອງການ.

## Runnable Examples

ແຕ່ລະຕົວຢ່າງແມ່ນແອັບ 3 ແທັບທີ່ສົມບູນ (Prebuilt, Base + Custom Validation ແລະ Benchmark 1,000+ ແຖວ):

```bash
pnpm install
pnpm dev:react    # examples/react   (React + React Hook Form + Zod)
pnpm dev:nextjs   # examples/nextjs  (Next.js App Router)
pnpm dev:vue      # examples/vue     (Vue 3 + VeeValidate)
pnpm dev:svelte   # examples/svelte  (Svelte 5 Runes)
pnpm dev:vanilla  # examples/vanilla (Framework-free DOM + Zod)
```

## Documentation & Specifications

### User & Framework Guides

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.lo-LA.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.lo-LA.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.lo-LA.md)

### AI Skills & Technical Specs

- AI Skills ຕາມ framework: [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- ສະຖາປັດຕະຍະກຳ ແລະ ຂໍ້ກຳນົດ: [`docs/specs/brd/brd.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.lo-LA.md) · [`docs/specs/spec/spec.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.lo-LA.md) · [`docs/specs/a11y-matrix/a11y-matrix.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.lo-LA.md) · [`docs/packages/core/overview.lo-LA.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md)
- ເອກະສານປະກອບສ່ວນ ແລະ benchmark: [`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **ລວມຢູ່:** 4 adapter ສາທາລະນະ (`react`, `vue`, `svelte`, `vanilla`), pipeline ແຖວ/ຖັນແບບ modular (`sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columnLayout`, `rows`), server block cache (`dataSource`), Fenwick virtualization ໃນຕົວ (`useDataGridVirtualizer` ແລະ Prebuilt auto-virtualization ເກີນ 1,000 ແຖວ), clipboard TSV & HTML `<table>` ພ້ອມ formula guard, undo/redo ຕາມ operation, fill handle, ປັບຂະໜາດຖັນ/ແຖວ, ການຮ່ວມມືກັບ TanStack Table ແລະ CSV/layout serialization.
- **ນອກຂອບເຂດສຳລັບ `v1.0.0-beta.4`:** ຕົວຂຽນໄຟລ໌ XLSX binary ໃນຕົວ (ແອັບສ້າງ XLSX ຜ່ານ `getDataGridExportMatrix`), ການເລືອກຫຼາຍຊ່ວງ (multi-range), ປະຫວັດແບບຮ່ວມມື/ຖາວອນ (undo/redo ໃນໜ່ວຍຄວາມຈຳເທົ່ານັ້ນ) ແລະ ການໃຊ້ `grouping` + `tree` ພ້ອມກັນ (`DG0011`).

## License

MIT
