# @zealakit/datagrid-react

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/react/overview.de-DE.md)

![Zealakit Data Grid cover](https://github.com/zealakit/datagrid/blob/main/assets/images/datagrid-cover.jpg?raw=true)

Zealakit Data Grid（Zealagrid）の React アダプターです。選択、範囲選択、編集、キーボードナビゲーション、クリップボード、元に戻す／やり直しといったスプレッドシート風のインタラクションを提供しつつ、データ、マークアップ、エディター、ビジュアルスタイルはアプリケーション側に委ねます。

コアエンジン（`@zealakit/datagrid`）および `@zealakit/ui-engine`（アクセシブルなライブリージョン通知とオーバーレイ／Escape スタッキング専用）は、React および React DOM とともに peer dependencies です。共有 DOM ランタイム（`@zealakit/datagrid-dom`）はプライベートであり、このアダプターに自動的にバンドルされます。

## Installation

```bash
pnpm add @zealakit/datagrid @zealakit/datagrid-react @zealakit/ui-engine
```

要件：

- React および React DOM `^18.0.0 || ^19.0.0`
- `@zealakit/ui-engine` `^1.0.0-beta.2`（アクセシビリティ通知およびオーバーレイレイヤー）
- ESM 対応バンドラーまたは Node ランタイム
- `@zealakit/datagrid`、`@zealakit/ui-engine`、`react`、`react-dom` は peer dependencies として宣言されています

## Three API levels

| API レベル | 最適な用途 |
| --- | --- |
| **Prebuilt Components** | 最小限のセットアップで動作するグリッドを素早く構築する。 |
| **Base Components** | カスタムグリッドレイアウトや振る舞いを構築する。 |
| **Hooks & Functions** | カスタムコンポーネントやアプリケーションロジックにグリッドの振る舞いを統合する。 |

3 つのレベルはすべて同じグリッドインスタンス、Core エンジン、状態、インタラクションハンドラー、ライフサイクルを使用します。`DataGrid` から `Grid` や Hooks に移行しても、基盤となるモデルは変わりません。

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

サブパスインポート（`/hooks`、`/components`、`/prebuilt`、`/utils`）はサポートされていません。すべての公開 API と公開型は `@zealakit/datagrid-react` から利用できます。

## Documentation

まずは Prebuilt Components から始めてください。より細かい制御が必要な場合のみ Base Components または Hooks & Functions に進んでください。

1. [Prebuilt Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/prebuilt-components.md) — 推奨される出発点
2. [Base Components](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/base-components.md) — カスタムグリッド UI の構成
3. [Hooks & Functions](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/hooks-and-functions.md) — 状態、コマンド、カスタム動作
4. [Examples](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/examples.md) — 各 API レベルの実践的な例
5. [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) — インスタンスメソッド、オプション、型、キーボードマップ

関連リンク：

- [リポジトリ概要](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md)
- [Core エンジン内部構造](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md)
- [コントリビューションガイド](https://github.com/zealakit/datagrid/blob/main/CONTRIBUTING.md)

## Rendering untrusted data

セルの値とヘッダーは信頼できないデータとして扱われます。組み込みのレンダラーとエディターはこれらをテキストとして出力し（React はデフォルトでテキストをエスケープします）、どのグリッドコンポーネントも `dangerouslySetInnerHTML` を受け付けません（すべてのカスタム prop 型から除外されています）。アダプターがセルデータから `href`、`src`、`action`、`style` の値を構築することは決してありません。

カスタムレンダラー（`cell`、`header`、エディター）はあなた自身のコードであるため、同様の原則を守ってください。値は React children としてレンダリングし、データから構築する URL はすべて検証し（`https:`/`mailto:` を許可し `javascript:` を拒否）、セル値から HTML を注入しないでください。

コピーされたテキストをスプレッドシートに貼り付けると、`=`、`+`、`-`、`@` で始まるセルが数式として実行される可能性があります。Prebuilt `DataGrid` はデフォルトでこのようなテキストにプレフィックス引用符を付与します（`features.clipboard.formulaGuard`: `"prefix-quote"` | `"strip"` | `"off"`）。Hooks と Base Components のデフォルトは `off` です（`createDataGrid({ formulaGuard })`）。数値が変更されることはなく、内部のコピー＆ペーストでは型付きの値が維持されます。バリデーターとコミットハンドラーは `AbortSignal`（`context.signal`）を受け取り、下書きが上書きされたり、セッションが終了したり、グリッドが破棄されたりすると中断されるため、ネットワーク呼び出しをキャンセルできます。コピー、切り取り、貼り付けには上限（デフォルトは 100 000 セル）があり、超過時は `too-large` を報告します。

## Quick tips for beginners & AI agents

- **メモ化：** 不要なインスタンスの再生成を避けるため、`<DataGrid>` に渡す `columns`、`features`、コールバックをメモ化する（またはコンポーネント外に定数として定義する）。
- **`onCellsChange` を渡す：** `clipboard`（切り取り／貼り付け）、`history`（元に戻す／やり直し）、または `fillHandle` を有効にする場合は常に `onCellsChange` を渡す。
- **リサイズ用の固定テーブルレイアウト：** 列幅とリサイズハンドルが正確に機能するよう、グリッドの `<table>` に `table-layout: fixed; width: 0; min-width: 100%;` を追加する。
- **自動仮想化：** `rows.length > 1000` の場合に自動で有効になります。より少ないデータセットで仮想化を有効にする場合は `features.virtualization: { height: 480, overscan: 5 }` を渡してください。
- **実行可能な 3 タブショーケース：** [`examples/react`](https://github.com/zealakit/datagrid/tree/main/examples/react)（`pnpm dev:react`）および完全な AI／プロ向けコントラクト [`skills/datagrid-react.md`](https://github.com/zealakit/datagrid/blob/main/skills/datagrid-react.md) を参照してください。

## A note on data ownership

グリッドが `rows` を直接ミューテートすることはありません。`rows` と `columns` を供給し、`onCellChange`/`onCellsChange` を通じて変更をコミットして、自身の状態を更新してください。高度な UI には `createDataGrid` で 1 つのインスタンスを作成し、Base Components に渡すか Hooks 経由で使用します。

組み込みモジュールはソート、フィルタリング、検索、グループ化、ツリー行、ページネーション、Fenwick 仮想化、列／行リサイズ、TSV/HTML クリップボード、元に戻す／やり直し履歴、フィルハンドル、CSV／レイアウトシリアライズを網羅しています。完全な範囲と制限については [API Reference](https://github.com/zealakit/datagrid/blob/main/packages/react/docs/api-reference.md) および[リポジトリ概要](https://github.com/zealakit/datagrid/blob/main/docs/overview/overview.ja-JP.md#scope-and-limitations)を参照してください。

## License

MIT
