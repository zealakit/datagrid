# Zealakit Data Grid (Zealagrid)

[English](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（**Zealagrid**）は、フレームワーク非依存の単一コアエンジンを中心に構築された**ヘッドレスファースト・スプレッドシート対応**データグリッドです。キーボード操作、セル・範囲選択、非同期バリデーション対応のインライン編集、TSV/HTML クリップボード、undo/redo 履歴、フィルハンドル、ソート、フィルタリング、検索、グループ化、ツリー行、ページネーション、仮想化、列・行リサイズ、CSV/レイアウトエクスポートを提供しつつ、データ、マークアップ、エディター、スタイリングは 100% アプリケーション側で所有できます。

ステータス：**`1.0.0-beta.3` — ベータプレリリース版。`1.0.0` までは API が変更される可能性があります。**

> **Note**
> `@zealakit/datagrid` および各フレームワークアダプター（`react`、`vue`、`svelte`、`vanilla`）には必須の CSS テーマが含まれず、渡された `rows` を直接変更することもありません。`@zealakit/datagrid`、お使いのフレームワークアダプター、`@zealakit/ui-engine` をインストールしてください。

## Packages (`v1.0.0-beta.3`)

ヘッドレスコアのみを使う場合は `@zealakit/datagrid` を、フレームワークアダプターを使う場合は `@zealakit/datagrid` および `@zealakit/ui-engine`（アクセシブルな live-region 通知とオーバーレイ/Escape スタック管理専用で、スタイルは含みません）とあわせてインストールしてください：

| パッケージ | スタック | インストール | ガイド & AI Skill |
| --- | --- | --- | --- |
| [`@zealakit/datagrid`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | Headless Core (TS/JS) | `pnpm add @zealakit/datagrid` | [Core Guide](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) |
| [`@zealakit/datagrid-react`](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | React 18 & 19 | `pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine` | [React Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) |
| [`@zealakit/datagrid-vue`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md) | Vue 3.5+ | `pnpm add @zealakit/datagrid @zealakit/datagrid-vue @zealakit/ui-engine` | [Vue Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) |
| [`@zealakit/datagrid-svelte`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md) | Svelte 5 | `pnpm add @zealakit/datagrid @zealakit/datagrid-svelte @zealakit/ui-engine` | [Svelte Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) |
| [`@zealakit/datagrid-vanilla`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) | Vanilla DOM / TS | `pnpm add @zealakit/datagrid @zealakit/datagrid-vanilla @zealakit/ui-engine` | [Vanilla Skill](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md) |

## Three Progressive API Levels

すべてのフレームワークアダプターは、共通のエンジンインスタンス上に同じ 3 つのレイヤーを提供します：

| API レベル | 適した用途 |
| --- | --- |
| **1. Prebuilt `<DataGrid>`** | 適切なデフォルトと機能フラグにより 60 秒で動作するグリッドを構築。 |
| **2. Base `<Grid*>` Components** | マークアップ、スタイリング（Tailwind、shadcn/ui、CSS）、カスタムエディターを完全に制御。 |
| **3. Hooks / Composables / Runes / Imperative** | 直接的なリアクティブ購読、カスタムツールバー、ヘッドレス統合。 |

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

Vue、Svelte、Vanilla DOM をお使いの場合は、[`docs/packages/vue/overview.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md)、[`docs/packages/svelte/overview.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md)、または [`docs/packages/vanilla/overview.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md) をご覧ください。

## Key Concepts

- **安定したセル識別：** すべてのセルは `getRowId` と列 ID から導出される `{ rowId, columnId }` で識別され、配列インデックスは使用しません。
- **単一グリッドインスタンス：** インスタンスごとにアクティブセル、選択範囲、編集セッションは最大 1 つです。Prebuilt、Base、hook/composable UI は同じインスタンスを共有します。
- **ドラフトはデータではない：** 編集ではセッション内に `initialValue` と `draftValue` を保持します。`rows` が更新されるのは `onCellChange` または `onCellsChange` がコミットされたときのみです。
- **明示的な編集：** コミット前に同期/非同期バリデーションが実行されます（`AbortSignal` によるキャンセル対応）。フォーカス喪失、アンマウント、スクロール時に暗黙的にコミットされることはありません。
- **データとスタイルはアプリ所有：** グリッドが `rows` を直接変更することはなく、必須の CSS テーマも同梱しません。
- **組み込みモジュラーパイプライン：** `sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`、`dataSource` サーバーブロックキャッシュ、Fenwick `virtualization`、`clipboard`、`history`、`fillHandle`、CSV/レイアウトエクスポートを必要に応じて有効化できます。

## Runnable Examples

各サンプルは 3 タブ構成の完全なショーケースです（Prebuilt、Base + カスタムバリデーション、1,000+ 行ベンチマーク）：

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

- [React Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) · [Prebuilt](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) · [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) · [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) · [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) · [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md)
- [Vue Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vue/overview.ja-JP.md)
- [Svelte Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/svelte/overview.ja-JP.md)
- [Vanilla Overview](https://github.com/zealakit/datagrid/blob/main/docs/packages/vanilla/overview.ja-JP.md)

### AI Skills & Technical Specs

- フレームワーク別 AI スキル：[`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) · [`skills/datagrid-vue.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vue.md) · [`skills/datagrid-svelte.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-svelte.md) · [`skills/datagrid-vanilla.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-vanilla.md)
- アーキテクチャと仕様：[`docs/specs/brd/brd.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/brd/brd.ja-JP.md) · [`docs/specs/spec/spec.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/spec/spec.ja-JP.md) · [`docs/specs/a11y-matrix/a11y-matrix.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/specs/a11y-matrix/a11y-matrix.ja-JP.md) · [`docs/packages/core/overview.ja-JP.md`](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md)
- コントリビューションとベンチマーク：[`CONTRIBUTING.md`](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md) · [`AGENTS.md`](https://github.com/zealakit/datagrid/blob/main/AGENTS.md) · [`benchmarks/README.md`](https://github.com/zealakit/datagrid/blob/main/benchmarks/README.md)

## Scope and Limitations

- **含まれる機能：** 4 つの公開アダプター（`react`、`vue`、`svelte`、`vanilla`）、モジュラー行/列パイプライン（`sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`）、サーバーブロックキャッシュ（`dataSource`）、組み込み Fenwick 仮想化（`useDataGridVirtualizer` および 1,000 行超での Prebuilt 自動仮想化）、数式ガード付き TSV & HTML `<table>` クリップボード、操作ベースの undo/redo、フィルハンドル、列/行リサイズ、TanStack Table 相互運用、CSV/レイアウトシリアライズ。
- **`v1.0.0-beta.3` の対象外：** 組み込み XLSX バイナリライター（アプリ側で `getDataGridExportMatrix` を用いて生成）、複数範囲選択（multi-range）、協調編集・永続履歴（メモリ内 undo/redo のみ）、`grouping` + `tree` の同時使用（`DG0011`）。

## License

MIT
