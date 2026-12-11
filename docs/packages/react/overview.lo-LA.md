# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

ຕົວແປງ React ສຳລັບ Zealakit Data Grid (Zealagrid). ມັນສະໜອງພຶດຕິກຳການໂຕ້ຕອບແບບສະເປຣດຊີດ — ການເລືອກ, ຂອບເຂດ, ການແກ້ໄຂ, ການນຳທາງດ້ວຍແປ້ນພິມ, ຄລິບບອດ, ແລະ ຍົກເລີກ/ເຮັດຄືນ — ໃນຂະນະທີ່ປ່ອຍໃຫ້ຂໍ້ມູນ, ມາກອັບ, ຕົວແກ້ໄຂ, ແລະ ຮູບແບບການສະແດງຜົນຢູ່ພາຍໃຕ້ການຄວບຄຸມຂອງແອັບພລິເຄຊັນ.

ເຄື່ອງຈັກຫຼັກ (`@zealakit/datagrid`) ແລະ `@zealakit/ui-engine` (ໃຊ້ສະເພາະສຳລັບການປະກາດ live-region ເພື່ອການເຂົ້າເຖິງ ແລະ ການຊ້ອນທັບ/ປຸ່ມ Escape) ແມ່ນ peer dependencies ພ້ອມກັບ React ແລະ React DOM. ຣັນທາມ DOM ທີ່ໃຊ້ຮ່ວມກັນ (`@zealakit/datagrid-dom`) ແມ່ນສ່ວນຕົວ ແລະ ຖືກມັດລວມເຂົ້າໃນຕົວແປງນີ້ໂດຍອັດຕະໂນມັດ.

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

ຄວາມຕ້ອງການ:

- React ແລະ React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2` (ການປະກາດການເຂົ້າເຖິງ ແລະ ຊັ້ນຊ້ອນທັບ)
- ບັນເດີເລີ ຫຼື ຣັນທາມ Node ທີ່ຮອງຮັບ ESM
- `@zealakit/datagrid`, `@zealakit/ui-engine`, `react`, ແລະ `react-dom` ຖືກປະກາດເປັນ peer dependencies

## Three API levels

| ລະດັບ API | ເໝາະສົມທີ່ສຸດສຳລັບ |
| --- | --- |
| **Prebuilt Components** | ການໄດ້ຕາຕະລາງທີ່ໃຊ້ງານໄດ້ດ້ວຍການຕັ້ງຄ່າໜ້ອຍທີ່ສຸດ. |
| **Base Components** | ການສ້າງໂຄງຮ່າງ ແລະ ພຶດຕິກຳຕາຕະລາງແບບກຳນົດເອງ. |
| **Hooks & Functions** | ການລວມພຶດຕິກຳຕາຕະລາງເຂົ້າໃນຄອມໂພເນັນ ແລະ ໂລຈິກແອັບພລິເຄຊັນແບບກຳນົດເອງ. |

ທັງສາມລະດັບໃຊ້ອິນສະແຕນຕາຕະລາງ, ເຄື່ອງຈັກ Core, ສະຖານະ, ຕົວຈັດການການໂຕ້ຕອບ, ແລະ ວົງຈອນຊີວິດດຽວກັນ. ການຍ້າຍຈາກ `DataGrid` ໄປຫາ `Grid` ຫຼື hooks ບໍ່ໄດ້ປ່ຽນແປງໂມເດວພື້ນຖານ.

```tsx
import {
  DataGrid,
  Grid,
  GridRow,
  GridCell,
  createDataGrid,
  useDataGridState,
} from "@zealakit/datagrid-react";
```

ບໍ່ຮອງຮັບການນຳເຂົ້າຜ່ານເສັ້ນທາງຍ່ອຍ (`/hooks`, `/components`, `/prebuilt`, `/utils`). ທຸກ API ສາທາລະນະ ແລະ ປະເພດສາທາລະນະແມ່ນມີໃຫ້ຈາກ `@zealakit/datagrid-react`.

## Documentation

ເລີ່ມຕົ້ນດ້ວຍ Prebuilt Components. ຍ້າຍໄປຫາ Base Components ຫຼື Hooks & Functions ສະເພາະເມື່ອທ່ານຕ້ອງການການຄວບຄຸມເພີ່ມເຕີມ.

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — ຈຸດເລີ່ມຕົ້ນທີ່ແນະນຳ
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — ປະກອບ UI ຕາຕະລາງແບບກຳນົດເອງ
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — ສະຖານະ, ຄຳສັ່ງ, ແລະ ພຶດຕິກຳແບບກຳນົດເອງ
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — ຕົວຢ່າງພາກປະຕິບັດສຳລັບແຕ່ລະລະດັບ API
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — ເມທອດອິນສະແຕນ, ຕົວເລືອກ, ປະເພດ, ແລະ ແຜນຜັງແປ້ນພິມ

ເອກະສານທີ່ກ່ຽວຂ້ອງ:

- [ພາບລວມຄັງລະຫັດ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md)
- [ໂຄງສ້າງພາຍໃນຂອງ Core engine](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md)
- [ຄູ່ມືການປະກອບສ່ວນ](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

ຄ່າຂອງເຊວ ແລະ ສ່ວນຫົວຖືກປະຕິບັດເປັນຂໍ້ມູນທີ່ບໍ່ໜ້າເຊື່ອຖື. ຕົວສະແດງຜົນ ແລະ ຕົວແກ້ໄຂໃນຕົວຈະສະແດງພວກມັນເປັນຂໍ້ຄວາມ (React ຈະ escape ຂໍ້ຄວາມໂດຍຄ່າເລີ່ມຕົ້ນ), ແລະ ບໍ່ມີຄອມໂພເນັນຕາຕະລາງໃດຮັບເອົາ `dangerouslySetInnerHTML` (ມັນຖືກຕັດອອກຈາກທຸກປະເພດ prop ແບບກຳນົດເອງ). ຕົວແປງບໍ່ເຄີຍສ້າງຄ່າ `href`, `src`, `action` ຫຼື `style` ຈາກຂໍ້ມູນເຊວ.

ຕົວສະແດງຜົນແບບກຳນົດເອງ (`cell`, `header`, ຕົວແກ້ໄຂ) ແມ່ນລະຫັດຂອງທ່ານ, ສະນັ້ນຈົ່ງຮັກສາຫຼັກການນັ້ນໄວ້: ສະແດງຄ່າເປັນ React children, ກວດສອບ URL ໃດໆທີ່ທ່ານສ້າງຈາກຂໍ້ມູນ (ອະນຸຍາດ `https:`/`mailto:` ແລະ ປະຕິເສດ `javascript:`), ແລະ ຢ່າແຊກ HTML ຈາກຄ່າເຊວ.

ຂໍ້ຄວາມທີ່ຄັດລອກສາມາດວາງລົງໃນສະເປຣດຊີດໄດ້, ເຊິ່ງອາດຈະປະມວນຜົນເຊວທີ່ຂຶ້ນຕົ້ນດ້ວຍ `=`, `+`, `-` ຫຼື `@` ເປັນສູດ. Prebuilt `DataGrid` ຈະໃສ່ເຄື່ອງໝາຍວົງຢືມນຳໜ້າຂໍ້ຄວາມດັ່ງກ່າວໂດຍຄ່າເລີ່ມຕົ້ນ (`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`); hooks ແລະ Base Components ມີຄ່າເລີ່ມຕົ້ນເປັນ `off` (`createDataGrid({ formulaGuard })`). ຕົວເລກຈະບໍ່ຖືກປ່ຽນແປງ ແລະ ຄ່າທີ່ມີປະເພດຈະຍັງຄົງຢູ່ໃນການຄັດລອກ ແລະ ວາງພາຍໃນ. ຕົວກວດສອບ ແລະ ຕົວຈັດການການຢືນຢັນຈະໄດ້ຮັບ `AbortSignal` (`context.signal`) ທີ່ຈະຍົກເລີກເມື່ອຮ່າງຖືກແທນທີ່, ເຊສຊັນສິ້ນສຸດ ຫຼື ຕາຕະລາງຖືກທຳລາຍ, ເພື່ອໃຫ້ສາມາດຍົກເລີກການຮ້ອງຂໍເຄືອຂ່າຍໄດ້. ການຄັດລອກ, ຕັດ ແລະ ວາງມີຂອບເຂດຈຳກັດ (ຄ່າເລີ່ມຕົ້ນ 100 000 ເຊວ) ແລະ ລາຍງານ `too-large`.

## Quick tips for beginners & AI agents

- **Memoize `columns`, `features`, ແລະ callbacks** ທີ່ສົ່ງໄປຫາ `<DataGrid>` (ຫຼື ປະກາດຄ່າຄົງທີ່ໄວ້ນອກຄອມໂພເນັນ) ເພື່ອຫຼີກລ່ຽງການສ້າງອິນສະແຕນຄືນໃໝ່ໂດຍບໍ່ຈຳເປັນ.
- **ສົ່ງ `onCellsChange`** ທຸກຄັ້ງທີ່ເປີດໃຊ້ `clipboard` (ຕັດ/ວາງ), `history` (ຍົກເລີກ/ເຮັດຄືນ), ຫຼື `fillHandle`.
- **ໂຄງຮ່າງຕາຕະລາງຄົງທີ່ສຳລັບການປັບຂະໜາດ:** ເພີ່ມ `table-layout: fixed; width: 0; min-width: 100%;` ໃສ່ `<table>` ຂອງຕາຕະລາງເພື່ອໃຫ້ຄວາມກວ້າງຖັນ ແລະ ຕົວຈັບປັບຂະໜາດເຮັດວຽກໄດ້ຢ່າງແມ່ນຍຳ.
- **ການຈຳລອງອັດຕະໂນມັດ (Auto-virtualization)** ຈະເປີດໃຊ້ອັດຕະໂນມັດເມື່ອ `rows.length > 1000`; ສົ່ງ `features.virtualization: { height: 480, overscan: 5 }` ເພື່ອເປີດໃຊ້ການຈຳລອງໃນຊຸດຂໍ້ມູນທີ່ນ້ອຍກວ່າ.
- **ເບິ່ງຕົວຢ່າງ 3 ແທັບທີ່ໃຊ້ງານໄດ້** ໃນ [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react) (`pnpm dev:react`) ແລະ ສັນຍາ AI/pro ສະບັບເຕັມໃນ [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md).

## A note on data ownership

ຕາຕະລາງບໍ່ເຄີຍປ່ຽນແປງ `rows` ຂອງທ່ານໂດຍກົງ. ສະໜອງ `rows` ແລະ `columns`, ຢືນຢັນການປ່ຽນແປງຜ່ານ `onCellChange`/`onCellsChange`, ແລະ ອັບເດດສະຖານະຂອງທ່ານເອງ. ສຳລັບ UI ຂັ້ນສູງ, ໃຫ້ສ້າງອິນສະແຕນໜຶ່ງດ້ວຍ `createDataGrid` ແລະ ສົ່ງມັນໄປຫາ Base Components ຫຼື ໃຊ້ຜ່ານ hooks.

ໂມດູນໃນຕົວປະກອບມີການຈັດລຽງ, ການກັ່ນຕອງ, ການຄົ້ນຫາ, ການຈັດກຸ່ມ, ແຖວຕົ້ນໄມ້, ການແບ່ງໜ້າ, ການຈຳລອງ Fenwick, ການປັບຂະໜາດຖັນ/ແຖວ, ຄລິບບອດ TSV/HTML, ປະຫວັດຍົກເລີກ/ເຮັດຄືນ, ຕົວຈັບຕື່ມຂໍ້ມູນ, ແລະ ການແປງ CSV/layout. ເບິ່ງ [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) ແລະ [ພາບລວມຄັງລະຫັດ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md#scope-and-limitations) ສຳລັບຂອບເຂດ ແລະ ຂໍ້ຈຳກັດທັງໝົດ.

## License

MIT
