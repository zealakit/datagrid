# Technical Specification — Zealakit Data Grid (Zealagrid)

## 1. Layered Architecture & Dependency Rules

### 1.1 Package Topology

Zealakit Data Grid は厳格な単方向依存フロー（`core → dom → adapters`）を強制します：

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

| パッケージ | パス | 可視性 | 役割とビルド |
| --- | --- | --- | --- |
| `@zealakit/datagrid` | [`packages/core`](../../../packages/core/package.json) | `private: true` | 18 個のサブパスエクスポート対象ドメインフォルダで構成される純粋な TypeScript エンジン（`tsc -p tsconfig.build.json`、`"sideEffects": false`）。 |
| `@zealakit/datagrid-dom` | [`packages/dom`](../../../packages/dom/package.json) | `private: true` | フレームワーク非依存の DOM ランタイム（`clipboard`、`diagnostics`、`fill`、`grid`、`interaction`、`keyboard`、`selection`、`server`、`shared`、`sizing`、`state`、`tanstack`、`types`）+ 共有アダプタ適合テストスイート（`packages/dom/tests/conformance`）。 |
| `@zealakit/datagrid-react` | [`packages/react`](../../../packages/react/package.json) | 公開（`1.0.0-beta.1`） | 主力 React アダプタ。`core` と `dom` は `devDependencies` であり、パック時に `dist/vendor/{core,dom}` にベンダリングされます。 |
| `@zealakit/datagrid-vue` / `-svelte` / `-vanilla` | `packages/{vue,svelte,vanilla}` | セクション 6 を参照 | `dom` を共有し、`packages/dom/tests/conformance` に合格する兄弟アダプタ。 |

### 1.2 Domain DAG (`scripts/check-domains.ts`)

`pnpm check:domains` は `packages/core/src` と `packages/react/src` 内の静的および動的な `import`/`export` エッジを解析し、許可されていないフォルダ間依存が見つかった場合は非ゼロで終了します：

- **Core (`packages/core/src/*`)**：
  - `foundation` → `[]`
  - `view` → `["foundation"]`
  - `store`、`headers` → `["foundation", "view"]`
  - `sizing`、`selection` → `["foundation", "view", "store"]`
  - `editing`、`modules` → `["foundation", "view", "store", "selection"]`（注：`modules` は `selection` を省略し、`["foundation", "view", "store", "editing"]` を使用）
  - `history` → `["foundation", "view", "store", "editing"]`
  - `clipboard` → `["foundation", "view", "store", "selection", "editing"]`
  - `keyboard` → `["foundation", "view", "selection", "editing"]`
  - `fill` → `["foundation", "view", "store", "editing", "clipboard"]`
  - `serialization` → `["foundation", "clipboard"]`
  - `row-model`、`columns`、`rows` → `["foundation", "view", "modules"]`
  - `data-source` → `["foundation", "row-model"]`
  - `grid` → `["foundation", "view", "store", "headers", "sizing", "selection", "editing", "history", "clipboard", "keyboard", "modules", "fill"]`
- **React (`packages/react/src/*`)**：
  - `types` → `[]`
  - `shared` → `["types"]`
  - `state` → `["types", "shared"]`
  - ドメインフォルダ（`a11y`、`headers`、`sizing`、`selection`、`editing`、`history`、`announcements`）→ `["types", "shared", "state"]`
  - 複合フォルダ（`keyboard`、`clipboard`、`frozen-layout`、`server`、`layout`、`data-export`）→ `lowerLayers` + `domainFolders`；`context-menu` は追加で `"clipboard"`、`"history"` を許可。
  - `grid` → 上記すべてのフォルダ；`components/base` → 上記すべてのフォルダ + `"grid"`；`components/prebuilt` → 上記すべてのフォルダ + `"grid"` + `"components/base"`。
  - 実装モジュールは対象モジュールを直接インポートしなければならず、ルートバレル（`packages/react/src/index.ts`）を**決して**インポートしてはなりません。

### 1.3 Package Isolation (`scripts/check-isolation.mjs`)

**ルール X36** を強制します：シンボリックリンクを辿りつつリポジトリ内の全ファイル（`node_modules`、`dist`、`build`、`coverage`、`artifacts`、`.next`、`.svelte-kit`、`README*`、`CHANGELOG*`、ロックファイル、および `plans/docs/_plans` の markdown を除外）をスキャンします。`overlay`、`disclosure`、`omniselect`、`chrono`、`notice`、`pattern-input`、`treeview`、または `quill` に対する `@zealakit/<other-component>` や相対兄弟パス（`../<other-component>`）が出現した場合は失敗します。共有されるのは `@zealakit/ui-engine` のみです。

### 1.4 `@zealakit/ui-engine` Integration Points

`@zealakit/ui-engine`（`^1.0.0-beta.1`）はページレベルの調整にのみ使用され、視覚的スタイリングには決して使用されません：

| プリミティブ | React 呼び出し箇所 | 兄弟アダプタ呼び出し箇所 | 動作と契約 |
| --- | --- | --- | --- |
| `announce` | [`packages/react/src/announcements/announcements.ts`](../../../packages/react/src/announcements/announcements.ts)、[`packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-row-model-ui.tsx) | `vue/src/composables-extra.ts`、`svelte/src/readers-extra.ts`、`vanilla/src/attach.ts` | フォーマット済みのグリッド/ページャーメッセージ（`active-cell`、`range`、`edit-start`、`edit-end`、`edit-validation-failed`、`clipboard`、`clear`、`history`）をエンジンのページ全体のライブリージョンへ送信します。`useDataGridAnnouncements` は `{ announce }` のみを返します（リージョン要素はレンダリングしません）。 |
| `createLayer` | [`packages/react/src/components/base/data-grid-editor.tsx`](../../../packages/react/src/components/base/data-grid-editor.tsx)、[`packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx`](../../../packages/react/src/components/prebuilt/view/prebuilt-context-menu.tsx) | `vue/src/components.ts`、`svelte/src/components/DataGridEditor.svelte`、`vanilla/src/attach.ts` | アクティブな `DataGridEditor` と `PrebuiltContextMenu` をエンジンのレイヤースタックに登録し、編集のキャンセルや外側のダイアログを閉じる前に `Escape` で最上位のオーバーレイ（ドロップダウンなど）を閉じられるようにします。カスタムエディタは `preventDefault()` を呼び出して `Escape` を保持します。 |

---

## 2. Public API Contract (`packages/react/src/index.ts` & Types)

- **単一エントリポイント**：`package.json` は `exports["."] = { types: "./dist/index.d.ts", import: "./dist/index.js", default: "./dist/index.js" }` を定義します（`scripts/validate-package.ts` はサブパスエクスポートや `export * from` ワイルドカードを拒否します）。
- **3 つの段階的レイヤー**：
  1. **フックと関数**：`createDataGrid`、状態/購読フック（`useDataGridState`、`useDataGridView`、`useDataGridSelection`、`useDataGridRange`、`useDataGridRangeSelection`、`useDataGridEditing`、`useDataGridCell`、`useDataGridRowIds`、`useDataGridColumnIds`、`useDataGridModule`）、インタラクションフック（`useDataGridKeyboard`、`useDataGridClipboard`、`useDataGridHistory`、`useDataGridEditInteraction`、`useDataGridEditorFocusTarget`、`useDataGridEditorKeyboard`、`useDataGridContextMenu`、`useDataGridAnnouncements`）、サイジング/レイアウト/仮想化（`useDataGridSizing`、`useDataGridColumnResize`、`useDataGridRowResize`、`useDataGridFrozenLayout`、`useDataGridVirtualizer`、`useDataGridAutoScroll`、`DATA_GRID_DEFAULT_MAX_SCROLL_SIZE`）、行/列モジュール（`sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columnLayout`、`rows`、およびフック、props ヘルパー、述語、`flattenSubRows`）、フィル（`getDataGridFillHandleProps`、`useDataGridFillPreview`、`useDataGridCellError`）、サーバー（`useDataGridLoading`、`useDataGridPendingWrites`）、永続化/エクスポート（`getDataGridLayoutState`、`setDataGridLayoutState`、`useDataGridLayoutState`、`exportDataGridCsv`、`exportDataGridCsvChunks`、`importDataGridCsv`、`getDataGridExportMatrix`、`getDataGridPrintModel`、`printDataGrid`、`printModelToHtml`、`useDataGridExport`、`downloadText`）、`fromTanStackTable`、結果ガード（`isDataGridSuccess`、`isDataGridError`、`isDataGridNoop`）、および Prebuilt メッセージパック（`dataGridMessagesEn`、`dataGridMessagesVi`、`dataGridMessagesZhCN`）。
  2. **ベースコンポーネント**：`Grid`、`GridHeader`、`GridHeaderRow`、`GridColumnHeader`、`GridSelectableColumnHeader`、`GridCornerHeader`、`GridBody`、`GridRow`、`GridRowHeader`、`GridCell`、`GridColumnResizeHandle`、`GridRowResizeHandle`、`GridEditor`、`DataGridEditor`。
  3. **Prebuilt コンポーネント**：`DataGrid`（コンポーネント値と `DataGrid<TRow, TRowId, TColumnId>` インスタンス型の両方をエクスポート）。

### 2.1 Prebuilt `<DataGrid>` Modes & Customization

`DataGrid`（[`data-grid.tsx`](../../../packages/react/src/components/prebuilt/data-grid.tsx)、[`props-types.ts`](../../../packages/react/src/components/prebuilt/props-types.ts)）は互いに排他的な 2 つの props 形式を受け入れます：
- **マネージドモード（`DataGridProps`）**：`rows`、`columns`、`getRowId` が必須です。`features`、トップレベルの利便性エイリアス（`editable`、`clipboard`、`history`）、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editingBehavior`、`contextMenu`、`frozenLayout`、`rowProps`、`getRowHeader`、`onGridReady`、`emptyState`、`messages` を受け入れます。
- **外部インスタンスモード（`DataGridExternalProps`）**：`instance`（`DataGrid<TRow, TRowId, string>`）および表示専用の `DataGridExternalFeatures`（`columnResizing`、`rowResizing`、`rowHeaders`、`filtering`、`grouping`、`columns`、`rowSelection`、`rowDetail`、`pinnedRows`、`rowOperations`、`fillHandle`、`virtualization`、`export`）を受け入れます。`instance` と任意のマネージド prop（`rows`、`columns`、`getRowId`、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editable`、`clipboard`、`history`）を混在させると、レンダー時に同期的にスローします。

**カスタマイズ面**：
- **列（[`column-types.ts`](../../../packages/react/src/components/prebuilt/columns/column-types.ts) の `DataGridColumnDef`）**：`type`（`"text" | "number" | "select" | "date" | "boolean" | "custom"`）、`accessorKey` または `getValue`、`formatValue`、カスタムセルレンダラ、`editable`（真偽値または述語）、`validate`、`clipboardCodec`、`sort`、`filter`、`aggregate`、`fillSeries`、`hideable`、`reorderable`、`flex`。
- **エディタ**：`column.component` は `DataGridColumnEditorProps`（`value`、`initialValue`、`setValue`、`commit`、`cancel`、`registerFocusTarget`、`a11y: { "aria-invalid", "aria-busy", "aria-describedby" }`）を受け取ります。
- **クロームとメニュー**：`rowProps`、`getRowHeader`、`emptyState`、`contextMenu.render`、`messages`（`Partial<DataGridMessages>`）。
- **モジュール**：Prebuilt では `features` 経由で宣言的に、Hooks/Base モードでは `createDataGrid({ modules: [...] })` / `useDataGridModule` 経由で命令的に設定します（`GridModule` は制限された `ModuleKernel` を受け取ります）。

### 2.2 Error Codes (`packages/core/src/foundation/errors.ts`) & Result Vocabulary

Core は安定したコードを持つ `GridError`（または数値/制約違反用の `GridRangeError`）をスローします。行/列 ID は `error.details` に格納され、`error.message` には決して含まれません：

| コード | 意味 | 主なスロー箇所 |
| --- | --- | --- |
| `DG0001` | 重複する行 ID | `store/kernel.ts`、`grid/update-view.ts`、`modules/row-pipeline.ts` |
| `DG0002` | 重複する列 ID | `store/kernel.ts`、`grid/update-view.ts` |
| `DG0003` | ストアが破棄済み | `store/kernel.ts` |
| `DG0004` | 通知パス中にコマンドが発行された | `editing/create-editing.ts`、`selection/create-selection.ts`、`grid/runtime-config.ts`、`grid/update-view.ts`、`modules/row-pipeline.ts` |
| `DG0005` | 編集セッションがアクティブな間の選択変更 | `selection/create-selection.ts` |
| `DG0006` | セルアドレスが存在しない | `view/cell-model.ts` |
| `DG0007` | 不明な行/列/ヘッダ ID | `sizing/create-sizing.ts`、`selection/create-selection.ts` |
| `DG0008` | 無効なサイズまたはサイズ制約 | `sizing/constraints.ts`、`sizing/context.ts` |
| `DG0009` | 無効なヘッダ設定 | `headers/header-config.ts` |
| `DG0010` | 重複するモジュール名 | `modules/create-modules.ts` |
| `DG0011` | 同じ種類のビューステージが 2 つ存在（`filter \| sort \| group \| paginate`） | `modules/view-pipeline.ts` |
| `DG0012` | 無効な行パッチ順序 | `view/row-patch.ts` |

コマンド結果は想定される拒否に対してスローするのではなく、判別可能なステータスオブジェクトを返します：`committed`、`unchanged`、`validation-failed`、`commit-failed`、`invalid-session`、`superseded`、`commit-in-progress`、`disabled`、`not-configured`、`invalid-*`、`in-progress`、`stale`、`not-editable`、`too-large`、`reorder-blocked-by-sort`。

---

## 3. Core & Adapter Mechanics & Invariants

### 3.1 Store, Identity & Notifications

- **論理的同一性**：セルは `{ rowId, columnId }` でキー付けされます。長さ・ID・順序が一致する場合に `updateView({ rows })` と `patchRows` が `O(replaced rows)` の高速パスを通れるよう、`getRowId` は行オブジェクトごとに決定的でなければなりません。
- **2 つのバージョンカウンタ**：`GridState.version` はあらゆる状態スナップショットの変更でインクリメントされます。`GridState.dataVersion` はビュー/データの変更時のみインクリメントされ（選択のみの変更では決してインクリメントされません）、選択変更によってクリップボード/フィル計画が無効化されるのを防ぎます。
- **セル単位購読と範囲差分**：`useDataGridCell` は `subscribeCell` 経由で購読します。範囲更新は順序保持の線形重複排除を用いて `O(min(observed, changed region))` でビットフラグ差分（`inRange`、`isAnchor`、`edges`）を計算します。
- **リスナ分離と再入**：リスナは分離して実行されます（`onListenerError`、または複数スロー時は `AggregateError`）。再入的な選択コマンドは同じ通知パス内で排出されます。範囲、編集、ビュー、およびケイパビリティの各コマンドは通知中に呼び出されると `DG0004` をスローします。

### 3.2 Editing Lifecycle & Focus Restoration

- **ステートマシン**：`editing → validating → committing → closed`（`commit-failed` はセッションと下書きを開いたままにします）。下書きは `Object.is` 等価性を使用し、元の行を決して変更しません。
- **非同期安全性**：バリデータとコミットハンドラは `{ signal: AbortSignal }` を受け取り、破棄、下書きの上書き、セッション終了、またはペースト中のデータ変更時にアボートされます。古い非同期結果はセッション ID と下書きリビジョンを確認して破棄されます。
- **フォーカス管理**：`DataGridEditor` はアクティブな編集セルに対してのみマウントされます。エディタは `registerFocusTarget` 経由で入力要素を登録します。仮想化によるアンマウント/再マウントは Core セッションを保持し再マウント時に同期的に再フォーカスしますが、真のアンマウントはフォーカスが `document.body` に落ちた場合のみマイクロタスク経由でグリッドコンテナへフォールバックします。commit-on-blur や commit-on-unmount は存在しません。

### 3.3 Row-Model, Column & Row Pipelines

- **ステージ順序**：モジュールは正規順序 `filter → sort → group → paginate` で実行される `ViewStage` フックを登録し、続いて `rows` モジュールの `pin` ステージが実行されます。ステージのメモ化は入力の同一性、モデルバージョン、および読み取られた列を追跡します（ソート対象外の列を編集しても再ソートされません）。
- **編集時の固定**：`rowModel.deferReorderWhileEditing`（デフォルト `true`）により、編集中の行は編集が閉じるまで現在の視覚的位置に固定されます。`rowModel.selectionOnHide` のデフォルトは `"clamp"`（または `"clear"`）です。
- **Grouping と Tree の相互排他**：`grouping` と `tree` はどちらも `group` ステージを登録するため、両方をインストールすると `DG0011` がスローされます。`grouping` はインターン化された `GroupRowId`（`{ kind, path }`）を生成し、これは決して編集できず、切り取り/貼り付けでスキップされ、アプリケーションの行コールバックには決して渡されません。
- **列レイアウト（`columns` モジュール）**：`{ order, hidden, pinned: { left, right } }`、ヘッダ `groups`、および `setContainerWidth` による `flex` 幅配分を所有します。列の並び替えはセル購読者を発火させずにビューを 1 回だけ再導出します（`subscribeView`）。
- **行機能（`rows` モジュール）**：チェック行選択はセル範囲とは別に `{ mode: "include" | "exclude", ids }`（O(1) 全選択）を使用します。`detail` パネルはナビゲーション順から除外されます。`insertRows`/`deleteRows`/`duplicateRows`/`moveRows` は `commitRowChanges` 用の操作を計画し、競合チェック付きの独立した `undoRows`/`redoRows` スタックを維持します（`allowReorderWhileSorted` でない限りソート中の並び替えはブロックされます）。

### 3.4 Clipboard, Fill & History

- **クリップボード**：内部ペイロードはセルに `{ kind: "value" | "empty" }` をタグ付けします。TSV（`strict` / `lenient`）および DOM 非依存の HTML `<table>`（Excel の `x:num`/`x:bool` および Sheets の `data-sheets-value` に対応した `parseClipboardHtml` / `serializeClipboardHtml`）をサポートします。`formulaGuard`（`"off" | "prefix-quote" | "strip"`、Prebuilt デフォルト `"prefix-quote"`）がコピーされた文字列テキストを保護します。`maxCells`（デフォルト `100,000`）を超える操作は事前に `too-large` で失敗します。ペースト時のセル単位バリデーションの同時実行数デフォルトは `pasteValidationConcurrency = 16` です。
- **グループ化書き込み（`fill` ドメイン）**：`transaction`、`fill`、`replace` は 1 つの書き込みロック、バリデーションパイプライン、および単一の履歴操作を共有します。失敗した書き込みは `getCellError` / `useDataGridCellError` で読み取り可能なセル単位のエラーを保存します。
- **履歴**：影響を受けたセルの変更前/変更後差分を保存し（デフォルト上限 `100`）、逆方向の `commitCellChanges` バッチを適用する前に現在値との競合をチェックし、元に戻す/やり直し時には再バリデーションを行わず、コミット解決後にのみスタックを移動します。Prebuilt は `recordCommittedValues: true` を有効にします。

### 3.5 Prebuilt Managed Instance Lifecycle ([`managed-data-grid.tsx`](../../../packages/react/src/components/prebuilt/managed-data-grid.tsx) & [`features.ts`](../../../packages/react/src/components/prebuilt/features.ts))

- **ランタイム更新可能（再生成なし）**：`selection`、`editing`、`clipboard.{copy,cut,paste}` は `grid.setCapabilities(...)` 経由で更新されます。`columnResizing`、`rowResizing`、`rowHeaders`、`virtualization`、`export` は表示専用です。
- **再生成トリガー（`resolvedFeatures.signature`）**：`history`（有効/上限）、`onCellsChange` の有無、`formulaGuard`、`sorting`、`filtering`、`grouping`、`columns`、`rows`、`fillHandle`、`tree`、または `pagination` を変更するとインスタンスの再生成がトリガーされます。
- **アクティブ編集中の更新/再生成の遅延**：`grid.getState().editing !== null` の場合、ビュー更新（`pendingViewRef`）と再生成（`pendingRecreateRef`）は遅延され、編集が閉じた直後に `queueMicrotask` 経由でフラッシュされます。再生成時は有効であれば `activeCell` と `range` を保持します。
- **診断**：浅く同一な定義のまま `columns` 配列の参照同一性が 3 回以上連続で変化すると、`warnOnce` 経由で `columns-identity-churn` 警告を出力します。

### 3.6 Virtualization

- `useDataGridVirtualizer` は Core の行/列サイズ上に Fenwick 木を維持し、画面外のフォーカス復帰のためにフォーカスマネージャへ `scrollToCell` を登録し、`DATA_GRID_DEFAULT_MAX_SCROLL_SIZE` によってスクロール高さを上限設定します。
- Prebuilt（`PrebuiltGridView`）は、`features.virtualization: false | { overscan, height }` で明示的に上書きされない限り、`rows.length > 1000` のときに自動で行仮想化を有効にします（`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`、`overscan = 5`、ビューポート `height = 480`）。

### 3.7 Server Data-Source (`data-source` domain & `grid.server`)

- **ブロックキャッシュと並行性**：LRU エビクション付きでブロック単位に行範囲を読み込みます（アクティブ/編集中の行のブロックはエビクションから固定保護）。ソート/フィルタモデルの変更は進行中のリクエストをアボートし（`AbortSignal`）、キャッシュをパージして古いレスポンスを破棄します。
- **プレースホルダ行**：未読み込みのインデックスはインターン化された `{ kind: "placeholder", index }` ID（`grid.server.isPlaceholder(id)`）に解決されます。プレースホルダはナビゲート可能ですが編集不可、コピー時は空になり、`loading`/`data-loading` を公開し、解決後はそのインデックスの読み込み済み行へアクティブセル選択を引き継ぎます。
- **書き込みと厳格な制約**：セル単位の `"optimistic"` オーバーレイをサポートします（履歴はサーバー Promise 解決後にのみ記録）。**制約**：`search` は読み込み済みの行のみを検索します；未読み込みのコピーは空セルになります；プレースホルダへのペーストは失敗します；`selectAll` は exclude モードを使用します；**サーバーモードで `updateView({ columns })` を呼び出すことは禁止されています**（ラップされたサーバーアクセサを上書きするため）。

---

## 4. Build, Vendoring, Verification & Release Pipeline

### 4.1 Build & Pack-Time Vendoring

1. **非バンドル TypeScript ビルド**：各パッケージは `tsc -p tsconfig.build.json` でビルドされ（[`.changeset/tsc-build.md`](../../../.changeset/tsc-build.md) に従い Rslib から置換）、ESM `.js` と `.d.ts` を `dist/` に出力します。
2. **パック時ベンダリング（[`scripts/vendor-private-packages.ts`](../../../scripts/vendor-private-packages.ts)）**：
   - アダプタの `pnpm pack` tarball を一時ステージングディレクトリに展開します。
   - `packages/core/dist` → `package/dist/vendor/core` および `packages/dom/dist` → `package/dist/vendor/dom` をコピーします。
   - `.js`、`.d.ts`、`.svelte` ファイル内の引用符付き `@zealakit/datagrid` および `@zealakit/datagrid-dom` 指定子をすべて `dist/vendor/{core,dom}` への相対パスへ書き換えます（書き換え数が 0 件、または非リテラルなテンプレート指定子が残っている場合はスローします）。
   - パックされた `package.json` から `@zealakit/datagrid`、`@zealakit/datagrid-dom`、およびすべての `devDependencies` を削除し、`core`/`dom` のランタイム `dependencies` をマージして、`npm pack --ignore-scripts` で再パックします。

### 4.2 Quality, Budget & API Verification Gates

| スクリプト | ソース | 強制されるルール / しきい値 |
| --- | --- | --- |
| `pnpm api:check` | [`scripts/check-api.ts`](../../../scripts/check-api.ts) | `@microsoft/api-extractor`（`api:rollup` → `packages/react/.api/index.d.ts`）を実行し、コミット済みの [`packages/react/etc/public-api.d.ts`](../../../packages/react/etc/public-api.d.ts) との厳密なバイト単位の一致を要求します。 |
| `pnpm size:check` | [`scripts/check-size.ts`](../../../scripts/check-size.ts)、[`scripts/size-budget.json`](../../../scripts/size-budget.json) | `packages/{core,dom,react}/dist` 全体の gzip 圧縮 JS：ベースライン **`170,890` バイト gzip**、**許容誤差 `0.02`（2%）**、上限 **`174,307` バイト**。 |
| `pnpm validate:package` | [`scripts/validate-package.ts`](../../../scripts/validate-package.ts) | ベンダリング済み tarball をパックし、`dist/vendor/{core,dom}`、`.d.ts`/`.js` 内のプライベート指定子ゼロ、外部化された `react`/`react-dom`/`react/jsx-runtime`/`@zealakit/ui-engine`、`exports["."]` のみ、`sideEffects: false`、プレリリースタグの整合、およびクリーンなコンシューマ実行を検証します。 |
| `pnpm validate:tree-shaking` | [`scripts/validate-tree-shaking.ts`](../../../scripts/validate-tree-shaking.ts) | シナリオ `A-minimal-base-components`、`B-hooks-only`、`C-prebuilt-data-grid`、`D-mixed-api` 向けに Vite 本番ビルドを実行し、未使用のレイヤー/マーカー（`DataGrid`、`useDataGridContextMenu`、`useDataGridFrozenLayout`、`useDataGridAnnouncements`、`sorting` 等）がデッドコード削除されることをアサートします。 |
| `pnpm check:domains` | [`scripts/check-domains.ts`](../../../scripts/check-domains.ts) | `packages/core/src` または `packages/react/src` 内の不正なフォルダ間インポートをブロックします（セクション 1.2）。 |
| `pnpm check:isolation` | [`scripts/check-isolation.mjs`](../../../scripts/check-isolation.mjs) | ルール X36 コンポーネント間分離スキャン（セクション 1.3）。 |
| `pnpm check:html-sinks` | [`scripts/check-html-sinks.ts`](../../../scripts/check-html-sinks.ts) | `packages/` と `examples/` 全体で `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`dangerouslySetInnerHTML`、`v-html`、`{@html`、`setAttribute("style")`、`style.cssText` をブロックします。 |
| `pnpm check:internal-leak` | [`scripts/check-internal-leak.ts`](../../../scripts/check-internal-leak.ts) | 公開アダプタの `src/` と `README.md` 内の `/Users/`、`_plans-finish`、`_plans-init-monitor` を拒否します。 |
| `pnpm check:file-names` | [`scripts/check-file-names.ts`](../../../scripts/check-file-names.ts) | `.ts`/`.tsx`/`.js`/`.mjs`/`.css` ファイル名を kebab-case に強制します（Svelte は `PascalCase.svelte`）。 |
| `pnpm check:readmes` | [`scripts/check-readmes.ts`](../../../scripts/check-readmes.ts) | 公開アダプタ上の `README.md`（50 文字超、`TODO` なし、パッケージ名を記載）と `LICENSE` を検証します。 |
| `pnpm check:local-engine` | [`scripts/check-local-engine.ts`](../../../scripts/check-local-engine.ts) | `@zealakit/ui-engine` の配置を確認し、`link:`/`file:` 指定子を禁止します（競合についてはセクション 6 を参照）。 |
| `pnpm check:engine-usage` | [`scripts/check-engine-usage.ts`](../../../scripts/check-engine-usage.ts) | 必須の `src/` ツリー内の `@zealakit/ui-engine` インポートを確認します（`dom` の競合についてはセクション 6 を参照）。 |
| `pnpm test` / `test:browser` / `test:scripts` | ルート [`package.json`](../../../package.json) | Vitest ユニット/jsdom スイート、Vitest ブラウザ Playwright スイート、`scripts/tests/*.test.ts` 用 Node テストランナー。 |
| `pnpm compat` / `pnpm bench` | `scripts/compat-matrix.ts`、`benchmarks/` | React/TypeScript 互換性マトリクス + Core/React ベンチマーク。 |

### 4.3 Changesets & Release Pipeline

- `.changeset/pre.json` は `"tag": "beta"` の `"mode": "pre"` になっています。
- `pnpm changeset` → `pnpm version-packages` → `pnpm release:check`（`scripts/publish.ts` ドライラン）→ `pnpm release:beta`（`scripts/publish.ts --publish --tag beta`）。
- `scripts/publish.ts` は公開前にプレリリース `-beta.N` バージョンが `.changeset/pre.json` と一致することを検証し、全パッケージをビルドし、ベンダリング済み tarball を `artifacts/` にパックし、各 tarball に必須の `dist/vendor/{core,dom}` ファイルが含まれることを確認し、`/src/`、`/tests/`、`node_modules/`、`workspace:`、`link:`、および未書き換えの `@zealakit/datagrid-{core,dom}` 文字列を禁止します。

---

## 5. Known Limitations, Edge Cases & Open Decisions

- **未決の設計判断（`AGENTS.md`、`packages/core/README.md`）**：
  - **ADR 0006（未決）**：フローティングエディタレイヤー配置（`DataGridEditor` は現在 `createLayer` と統合されたレイヤー中立のセル単位スロットとしてレンダリングされます）。
  - **ADR 0007（保留）**：専用の TanStack Table アダプタ（`fromTanStackTable(table).sync()` による相互運用のみ）。
  - **キーボードと ARIA のトレードオフ**：`Tab`/`Shift+Tab` はデフォルトでグリッド内に留まります（`keyboard.tabBehavior: "exit"` はオプトイン）。disabled 状態の ARIA ケイパビリティモデルは存在しません。
- **未検証 / ゲート付きテストカバレッジ**：
  - [`docs/a11y-matrix.md`](../a11y-matrix/a11y-matrix.ja-JP.md)：手動スクリーンリーダーマトリクス（NVDA、JAWS、VoiceOver macOS/iOS、TalkBack）および IME マトリクス（日本語、簡体字中国語、韓国語、ベトナム語 Telex の Safari/Firefox）は `not run` です。
  - ルート [`README.md`](../../../README.md)：`v1.0.0-beta.1` の手動スクリーンリーダーおよびハイドレーションマトリクスは未完了です。
  - [`packages/react/tests/browser/grid.browser.test.tsx:91`](../../../packages/react/tests/browser/grid.browser.test.tsx#L91)：Chrome 以外のユーザーエージェントではブラウザテストがスキップされます（`it.skipIf(!navigator.userAgent.includes("Chrome"))`）。
- **アーキテクチャ上のボトルネックとエッジケース**：
  - **ビューの再構築**：`updateView({ rows })` で行を追加/削除/並び替えすると内部マップが再構築されます（`O(replaced rows)` 高速パスは行数、ID、順序が変わらない場合にのみ適用されます）。
  - **マネージドインスタンスの再生成**：`<DataGrid>` 上でモジュールベースの `features` の切り替えや `onCellsChange` の同一性変更を行うとストアが破棄・再生成されます（編集中は遅延されます）。
  - **サーバーモードの部分キャッシュ**：検索は読み込み済みの行のみを対象とします；未読み込みのコピーは空セルになります；プレースホルダへのペーストはブロックされます；`updateView({ columns })` はサーバーアクセサを破壊します。
  - **同期的なレイアウト通知**：Core はレイアウト/サイジング通知を同期的に発行するため、`useDataGridLayoutState` のような永続化フックでは `debounceMs` を使用すべきです。

---

## 6. Discrepancies & Follow-ups

以下の不一致が初期監査時に確認され、**是正済み**です（マルチアダプタ `1.0.0-beta.1` ポリシー）：

1. **`scripts/check-local-engine.ts` と `packages/react/package.json`・`scripts/validate-package.ts` の矛盾**：`scripts/check-local-engine.ts:22-26` はいずれかのパッケージが `@zealakit/ui-engine` を `peerDependencies` に置くと失敗しますが、これは `peerDependencies` に `"@zealakit/ui-engine": "^1.0.0-beta.1"` を要求する `packages/react/package.json:54`、`.changeset/ui-engine-peer.md`、および `scripts/validate-package.ts:206-210` と直接矛盾しています。さらに、`packages/vue`、`packages/svelte`、`packages/vanilla` は `src/` で `@zealakit/ui-engine` をインポートしているにもかかわらず `devDependencies` にのみ記載しています。
2. **`scripts/check-engine-usage.ts` と `packages/dom/src` の矛盾**：`scripts/check-engine-usage.ts:5` は `"dom"` に `@zealakit/ui-engine` のインポートを要求していますが、`packages/dom/src` には `@zealakit/ui-engine` のインポートが含まれていません。
3. **Vue / Svelte / Vanilla の公開可能性**：`AGENTS.md`（24、31、61 行目）および `.changeset/README.md` は Vue/Svelte を非公開/未公開とし React のみが公開可能と記述していますが、`packages/{vue,svelte,vanilla}/package.json` は `"private": false`、`"version": "1.0.0-beta.1"`、`"publishConfig": { "access": "public" }` を宣言しており、`scripts/validate-package.ts:159-160` は Vue と Svelte が公開可能であるとアサートし、`scripts/publish.ts:8-13` は 4 つすべてのアダプタを公開し、`artifacts/` には 4 つすべての `1.0.0-beta.1.tgz` tarball が格納されています。
4. **ルート `README.md` の古い制限事項**：`README.md:115-118` は組み込みのソート、フィルタリング、ページネーション、仮想化、HTML クリップボード、またはフィルハンドルが存在しないと主張しており、`packages/react/src/index.ts` で実装・エクスポートされているモジュールと矛盾しています。
5. **`packages/core/README.md` における未記載の `DG0012`**：`packages/core/src/foundation/errors.ts:17` は `DG0012`（`packages/core/src/view/row-patch.ts:56,63` でスロー）を定義していますが、`packages/core/README.md:375-387` から漏れています。
6. **`packages/core/README.md` の不完全なモジュール表**：`packages/core/README.md:32-45` は 12 個のドメインフォルダのみを列挙し、`packages/core/src/`、`packages/core/package.json`、`scripts/check-domains.ts` に存在する 6 個のアクティブなフォルダ（`row-model`、`columns`、`rows`、`fill`、`data-source`、`serialization`）が漏れています。
7. **`AGENTS.md` と `packages/core/README.md` におけるケイパビリティモデルの記述**：`AGENTS.md:31-32,211` および `packages/core/README.md:425-426` は disabled/read-only ケイパビリティモデルが存在しないと述べていますが、`capabilities`、`isCellEditable`、`setCapabilities`、および `aria-readonly` は `packages/core/README.md:77-119` と `packages/react/CHANGELOG.md:38-45` で実装・文書化されています（独立した `disabled` 状態/ARIA モデルのみが存在しません）。
8. **`AGENTS.md` における非推奨の `grid` エイリアス**：`AGENTS.md:161-163` は Prebuilt `DataGrid` 上の非推奨の `grid` エイリアスに言及していますが、`packages/react/src/components/prebuilt/data-grid.tsx` と `props-types.ts` は `instance` のみを受け入れます。
