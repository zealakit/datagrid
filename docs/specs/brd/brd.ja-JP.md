# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **製品:** Zealakit Data Grid（`zealakit-datagrid` / Zealagrid）
- **主要公開パッケージ:** `@zealakit/datagrid-react`（`v1.0.0-beta.1`、MIT ライセンス、ESM、`"sideEffects": false`）
- **バンドル内包プライベートパッケージ（vendored）:** `@zealakit/datagrid`、`@zealakit/datagrid-dom`（pack 時に `dist/vendor/{core,dom}` へ内包され、単独では公開されない）
- **兄弟アダプターパッケージ:** `@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte`、`@zealakit/datagrid-vanilla`（公開ステータスについてはセクション 8 を参照）
- **必須ピア依存関係:** `react`（`^18.0.0 || ^19.0.0`）、`react-dom`（`^18.0.0 || ^19.0.0`）、`@zealakit/ui-engine`（`^1.0.0-beta.1`）
- **ランタイムおよびワークスペース基準:** Node `>=22.12.0`、`pnpm@12.14.0`、TypeScript のみのソース（`^7.0.2`）
- **リリースライフサイクルフェーズ:** **Phase 13 — `v1.0.0-beta.1` リリース候補検証**（[`.changeset/pre.json`](../../../.changeset/pre.json) で `"tag": "beta"` のプレリリースモードが有効）。

---

## 2. Product Vision & Positioning

Zealakit Data Grid は、**ヘッドレスファーストでスプレッドシート機能を備えた React データグリッド**です。グリッドがすべてのスプレッドシート操作メカニクス（論理セル ID、選択、範囲ジオメトリ、編集セッション、キーボードナビゲーション、クリップボード、フィル/置換、Undo/Redo 履歴、モジュラー行/列パイプライン、仮想化インデックス）を所有する一方、アプリケーションコードはデータ取得/更新、DOM マークアップ、スタイリング/テーマ、カスタムエディターの完全な所有権を保持します。

### Key Positioning Pillars

1. **単一エントリーポイントからの段階的な 3 層 API（`@zealakit/datagrid-react`）**
   - **Prebuilt コンポーネント（`<DataGrid>`）**: 宣言的な `features`（マネージドモード）または外部 `instance`（外部モード）上で動作する、すぐ使えるマークアップと振る舞いを提供します。
   - **Base コンポーネント（`<Grid>`、`<GridHeader>`、`<GridBody>`、`<GridRow>`、`<GridCell>`、`<DataGridEditor>` など）**: スタイルを持たず `ref` を転送する合成可能なプリミティブであり、マークアップとスタイリングを利用者に委ねながら、管理対象の ARIA 属性と ID 属性を保護します。
   - **Hooks および関数（`createDataGrid`、`useDataGrid*`、prop ヘルパー）**: グリッド状態、コマンド、サイジング、クリップボード、履歴、行/列モジュール、エクスポート、レイアウト永続化への直接のプログラマティックアクセスおよび `useSyncExternalStore` ベースのアクセスを提供します。
   - 3 つの層すべてが**まったく同じ `DataGrid` インスタンス**上で動作し、状態を重複させることなく同じページやグリッド内で混在させることができます。

2. **最小限かつ焦点を絞った `@zealakit/ui-engine` 統合**
   - `@zealakit/ui-engine` はコンポーネント横断のページインフラストラクチャ（ページ全体のスクリーンリーダーライブリージョン通知 `announce` と Escape/オーバーレイスタック調整 `createLayer`）にのみ使用されます。
   - `@zealakit/ui-engine` はグリッドのスタイリングシステム、テーマプロバイダー、またはビジュアルコンポーネントキットでは**ありません**。

3. **人間の開発者と AI コーディングエージェント双方にとっての最高水準の使いやすさ**
   - **人間の開発者向け:** サブパスインポート不要、列定義とライターにまたがる TypeScript 型推論、組み込み i18n メッセージパック（`dataGridMessagesEn`、`dataGridMessagesVi`、`dataGridMessagesZhCN`）、および実行時 dev 診断（例：`columns-identity-churn` 警告）。
   - **AI コーディングエージェント向け:** 決定論的な状態不変条件、明示的なエラーコード（`DG0001`–`DG0012`）、明確な禁止呼び出しパターン、および自動リポジトリスクリプト（`check:domains`、`check:isolation`、`api:check`、`validate:package`、`validate:tree-shaking`）によって強制される曖昧さのない境界ルール。

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| ペルソナ | 主なエントリー層 | 目標と主な関心事 | よくある落とし穴とガードレール |
| --- | --- | --- | --- |
| **迅速導入 / 初級 React 開発者** | Prebuilt `<DataGrid>`（マネージドモード） | 状態ストアを手動で配線することなく、ソート、フィルタリング、ページネーション、クリップボードを備えた編集可能または読み取り専用テーブルを素早く出荷する。 | 1）毎回のレンダーで `columns` をインライン定義すると 3 レンダー後に `columns-identity-churn` 警告が発生する — `columns` をメモ化するかレンダー外で定義すること。<br>2）機能/モジュール `features`（`history`、`sorting`、`filtering` など）や `onCellsChange` を変更するとマネージドインスタンスが再生成される。<br>3）組み込み CSS テーマを期待しないこと — マークアップ/スタイルはアプリ所有のまま。<br>4）`onCellsChange` を渡さずに `cut`/`paste`/`history`/`fillHandle` を有効にするとバッチ書き込みがサイレントに無効化される。 |
| **パワーユーザー / カスタム UI 開発者** | Base コンポーネント（`<Grid*>`）+ Hooks（`createDataGrid`、`useDataGrid*`） | カスタムテーブルレイアウト、独自エディター（ポータル/ポップオーバー含む）、外部ツールバー、固定/スティッキーペイン、または単一ストアを共有するカスタム仮想化を構築する。 | 1）レンダー内で `createDataGrid(...)` を生成しない — レンダー外または安定した初期化子で生成すること。<br>2）blur/unmount による自動確定に頼らない — コミット/キャンセルは明示的に行う必要がある。<br>3）セル単位の `useDataGridCell` ではなく各セル内で `useDataGridState` を呼び出すとグリッド全体が再レンダーされる。 |
| **AI コーディングエージェント** | 全 3 層（`core → dom → react` 境界を遵守） | Core/Adapter の不変条件に違反したりアンチパターンを導入したりせず、正確で型安全かつアクセシブルな統合コードを生成する。 | セクション 3.3 の明示的な不変条件および禁止パターン契約に従うこと。 |

### 3.2 Primary Business Workflows

1. **管理・業務向け CRUD テーブル**
   - 型付き列（`"text" | "number" | "select" | "date" | "boolean" | "custom"`）、セル単位の編集可否（`isCellEditable`）、同期/非同期フィールドバリデーション（`validate`）、明示的な確定/キャンセルライフサイクル、行チェックボックス選択（O(1) 除外モード全選択付き `rows` モジュール）、および `commitRowChanges` による行の挿入/削除/複製/並び替え計画。
2. **スプレッドシートおよび一括データ入力**
   - 単一セルおよび矩形 `{ anchor, focus }` 範囲選択（`Shift+Arrow`、`Shift+Click`、オプションの `useDataGridAutoScroll` 付きポインタードラッグ、行選択 `Shift+Space`、列選択 `Ctrl/Cmd+Space`、全選択 `Ctrl/Cmd+A`）。
   - TSV および DOM 非依存 HTML `<table>` の解析/シリアライズを介したブラウザクリップボードのコピー/カット/ペースト、タイリングペースト（`fill: "tile"`）、数式インジェクション保護（`formulaGuard`、Prebuilt ではデフォルト `"prefix-quote"`）、ドラッグフィルハンドル（`"copy" | "series"`）、グループ化書き込み（`transaction`、`fill`、`replace`）、`Ctrl/Cmd+Enter` による範囲一括確定、競合チェック付き Undo/Redo（デフォルト上限 `100`）、および IME/Telex 安全な変換ハンドリング（`isComposing` + `keyCode === 229`）。
3. **サーバーサイド・ブロックキャッシュ付きデータテーブル**
   - LRU エビクション付き `data-source` ブロックキャッシュ（アクティブ行や編集中の行を含むブロックは決してエビクトしない）、ソート/フィルタ変更時の `AbortSignal` キャンセル、古いレスポンスの破棄、フォーカス移動可能で編集不可のプレースホルダー行（`{ kind: "placeholder", index }`）、ローディング/保留中書き込みフック（`useDataGridLoading`、`useDataGridPendingWrites`）、およびサーバー確認後にのみ履歴へコミットするオプションの `"optimistic"` 書き込みオーバーレイ。
4. **階層・グループ化・マスター/ディテールビュー**
   - `tree` モジュール（`getParentId`、`flattenSubRows`、`keep-ancestors`/`leaf-only` フィルタモード、`treegrid` ARIA 属性）。
   - `grouping` モジュール（複数列グループ化、組み込み集計 `sum`/`avg`/`min`/`max`/`count`/`countDistinct` またはカスタム集計関数、オプションのグループフッター、合成 `GroupRowId`）。
   - `rowDetail` 展開可能パネルおよび上下固定 `pinnedRows`。

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- コンシューマー/アプリコードで `@zealakit/datagrid` または `@zealakit/datagrid-dom` を直接インポートしては**ならない**。必ず `@zealakit/datagrid-react` からのみインポートすること。
- エディタードラフト内でソース行を直接ミューテートしては**ならない**。ドラフトは `commitEdit` / `commitCellChanges` が成功するまで Core 編集セッション内にのみ存在する。
- `<DataGrid>` に `instance` とマネージド props（`rows`、`columns`、`getRowId`、`onCellChange`、`onCellsChange`、`defaultActiveCell`、`editable`、`clipboard`、`history`）を同時に渡しては**ならない**（`packages/react/src/components/prebuilt/data-grid.tsx` で同期的に例外がスローされる）。
- 同じグリッド上で `grouping` モジュールと `tree` モジュールを組み合わせては**ならない**（どちらも `group` ビューステージを登録し、`DG0011` をスローする）。
- サーバー `dataSource` を使用中に `updateView({ columns })` を呼び出しては**ならない**（ラップされたサーバーアクセサーが失われる）。
- 同期ストア通知パス内で選択/範囲/編集/ビュー/ケーパビリティコマンドを発行しては**ならない**（`DG0004`、遅延された再入選択コマンドを除く）。
- 編集セッションがアクティブな間に選択または範囲を変更しては**ならない**（`DG0005`）。

---

## 4. Functional Requirements

| 領域 | 要件サマリー | 実装 / API |
| --- | --- | --- |
| **論理 ID** | すべてのセルは配列インデックスではなく、`getRowId` と列 ID から導出される `{ rowId, columnId }` でアドレス指定される。重複する行/列 ID はアトミックに失敗する必要がある（`DG0001`、`DG0002`）。 | `packages/core/src/foundation/`、`packages/core/src/store/kernel.ts` |
| **選択と範囲** | 単一アクティブセル、単一選択セル、単一 `{ anchor, focus }` 範囲；ケーパビリティ制御（`selectable`、`rangeSelectable`）；`Shift+Arrow`、`Shift+Click`、ポインタードラッグ、`Home`/`End`、`PageUp`/`PageDown`、`Ctrl/Cmd+Arrows`。 | `packages/core/src/selection/`、`useDataGridSelection`、`useDataGridRange`、`useDataGridRangeSelection` |
| **編集ライフサイクル** | ドラフトは未確定入力を隔離（`Object.is` 等価性）；バリデーションが確定に先行；blur/unmount/scroll では確定しない；非同期バリデーション/確定結果はセッション ID、ドラフトリビジョン、`AbortSignal` で保護される。仮想化によるアンマウント/再マウント時もセッションを保持しエディターフォーカスを復元する。 | `packages/core/src/editing/`、`DataGridEditor`、`useDataGridEditing`、`useDataGridEditorFocusTarget` |
| **ケーパビリティと権限** | グリッド単位（`editable`、`selectable`、`rangeSelectable`、`clipboard.{copy,cut,paste}`）およびセル単位（`isCellEditable`）のゲート制御。`setCapabilities` / `setCellEditabilityResolver` による実行時更新；`editable` の無効化はアクティブな編集をキャンセルし、読み取り専用ターゲットは `aria-readonly` を出力する。 | `packages/core/src/grid/runtime-config.ts`、`packages/core/src/view/` |
| **行モデル・列パイプライン** | 標準ステージ順序：`filter → sort → group → paginate`（＋ `rows` 内の最終 `pin` ステージ）。編集中の行は編集終了までその場に固定される（`deferReorderWhileEditing`、デフォルト `true`）。列モジュールは表示/非表示、順序、左右固定、多段ヘッダーグループ、`flex` 幅（`setContainerWidth`）を管理する。 | `packages/core/src/modules/`、`packages/core/src/row-model/`、`packages/core/src/columns/`、`packages/core/src/rows/` |
| **クリップボード・フィル・履歴** | TSV + HTML `<table>` クリップボード、タイリングペースト、列ごとの `clipboardCodec`、`formulaGuard`（`"off" \| "prefix-quote" \| "strip"`）、フィルハンドル（`"copy" \| "series"`）、グループ化書き込み（`transaction`/`fill`/`replace`）、および競合チェック付きインメモリ Undo/Redo（デフォルト上限 `100`）。 | `packages/core/src/clipboard/`、`packages/core/src/fill/`、`packages/core/src/history/` |
| **仮想化** | Core サイジング上の Fenwick 木サイズインデックス（`useDataGridVirtualizer`）+ `useDataGridAutoScroll`。Prebuilt は `rows.length > 1000`（`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`）で行仮想化を自動有効化し、デフォルトビューポート高 `480px`、オーバースキャン `5` 行を使用する。 | `packages/react/src/virtualization/`、`packages/react/src/components/prebuilt/features.ts` |
| **シリアライズと相互運用** | RFC 4180 CSV エクスポート、チャンク CSV エクスポート（サーバーブロック上の async-generator/chunked）、`pasteText` 経由の CSV インポート、エクスポートマトリクス（`getDataGridExportMatrix`）、印刷モデル/HTML（`printDataGrid`）、サニタイズ済みレイアウト永続化（`sanitizeLayoutState` + `useDataGridLayoutState`）、および TanStack Table 相互運用（`fromTanStackTable`）。 | `packages/core/src/serialization/`、`packages/react/src/data-export/`、`packages/react/src/layout/`、`packages/react/src/tanstack/` |
| **アクセシビリティと i18n** | 実 DOM フォーカス + ロービング `tabIndex`（`aria-activedescendant` 不使用）、コンテナ `tabIndex=-1` フォールバック、RTL 水平矢印ミラーリング（`direction: "auto"`）、`tabBehavior`（デフォルト `"navigate"` 対 `"exit"`）、`@zealakit/ui-engine` ライブリージョン通知とレイヤースタック、および EN/VI/zh-CN Prebuilt メッセージパック。 | `packages/react/src/a11y/`、`packages/react/src/announcements/`、`packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **レンダリングおよびアルゴリズム性能**
   - `useSyncExternalStore` + `subscribeCell` によるきめ細かいセル購読：単一セルのデータ編集、ペースト、カット、Undo は影響を受けるセルのみを再レンダーし、ドラフトのみの更新では非編集セルを再レンダーしない。
   - ビットフラグによる範囲差分計算（`inRange`、`isAnchor`、`edges`）は `O(min(observed, changed region))` で動作する。
   - `updateView({ rows })` と `patchRows` は、長さ・ID・順序が一致する場合に `O(replaced rows)` の高速パスを通る。
   - クリップボードのコピー/カット/ペーストは事前に `maxCells`（デフォルト `100,000`）を強制し、ペースト時のセル単位バリデーションは有界並行性（`pasteValidationConcurrency`、デフォルト `16`）を使用する。
2. **バンドルサイズと Tree-Shaking**
   - `packages/{core,dom,react}/dist` 配下のすべての `.js` ファイルの合計 gzip サイズは **`170,890` バイト gzip ± 2%** 以内（`scripts/size-budget.json` および `scripts/check-size.ts` により最大 **`174,307` バイト**）に収める必要がある。
   - パッケージは `"sideEffects": false` を維持し、Hooks-only、Base-only、Prebuilt-only、Mixed-API の各バンドルに対する Vite プロダクション tree-shaking 検証（`scripts/validate-tree-shaking.ts`）に合格する必要がある。
3. **セキュリティと安全な DOM 境界**
   - コピー/カットされたスプレッドシートテキストは `formulaGuard`（Prebuilt のデフォルトは `"prefix-quote"`）をサポートし、数値型を保持したまま文字列値の先頭の `=`、`+`、`-`、`@`、`\t`、`\r` 文字を無害化する。
   - `packages/` および `examples/` 全体で HTML インジェクションシンクがゼロであること：`scripts/check-html-sinks.ts` は `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`dangerouslySetInnerHTML`、`v-html`、`{@html`、`setAttribute("style")`、`style.cssText` をブロックする。
   - `GridError` / `GridRangeError` のメッセージには行 ID や列 ID を決して埋め込まない（構造化 ID は `details` に格納される）。
   - `sanitizeLayoutState` は信頼できない JSON で決して例外を投げず、プロトタイプ汚染キー（`__proto__`）を除去し、レイアウトペイロードサイズを制限する。
4. **アーキテクチャ、分離、および移植性**
   - `scripts/check-domains.ts` によって強制される厳格なドメイン DAG。
   - `scripts/check-isolation.mjs` によって強制されるコンポーネント間分離（Rule X36）（`@zealakit/ui-engine` 以外の兄弟 `@zealakit/*` コンポーネントへの参照禁止）。
   - `scripts/check-internal-leak.ts` による内部ワークスペースパス漏洩のブロック。
   - `scripts/check-file-names.ts` によるケバブケースのソースファイル名強制。
   - 外部ピア依存関係（`react`、`react-dom`、`@zealakit/ui-engine`）は `dist/` に決してバンドルしてはならない。

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| 対象範囲（`v1.0.0-beta.1`） | 明示的に延期 / 対象外 |
| --- | --- |
| `@zealakit/datagrid-react` 3 層公開 API + 内包 `core` & `dom` | `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` の公開（`AGENTS.md` / `.changeset/README.md` に準拠；セクション 8 を参照） |
| TSV クリップボード + DOM 非依存 HTML `<table>` サブセット（`parseClipboardHtml` / `serializeClipboardHtml`） | リッチ/Excel 専用のバイナリ/XML クリップボード形式；組み込み XLSX ファイルライター（アプリは `getDataGridExportMatrix` を使用） |
| 単一矩形範囲 `{ anchor, focus }` | 複数範囲 / 不連続範囲選択 |
| インメモリ操作履歴（上限 `100`）、競合チェック付き | 協調編集、永続化、またはタイムトラベル履歴 |
| セル単位 `DataGridEditor` スロット + `createLayer` 統合 | 最終的なフローティングエディターレイヤー配置の決定（ADR 0006 は Open のまま） |
| 編集可否とケーパビリティモデル（`editable`、`selectable`、`rangeSelectable`、`isCellEditable`、`aria-readonly`） | 独立した `disabled` 状態 ARIA ケーパビリティモデル |
| `fromTanStackTable` 相互運用ヘルパー | 完全な専用 TanStack Table アダプター（ADR 0007 Deferred） |
| モジュラー `sorting`、`filtering`、`search`、`grouping`、`tree`、`pagination`、`columns`、`rows`、`fill`、`data-source` | `crossPageNavigation: "turn-page"`、集計値によるグループソート、固定グループフッター、データ認識型の非空セルへのジャンプ |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

リリース前にルート [`package.json`](../../../package.json) 内のすべてのチェックに合格する必要があります：
1. **`pnpm check`**: `pnpm build`、`pnpm typecheck`、`pnpm test`（Vitest ユニット/jsdom スイート）、`pnpm check:isolation`、`pnpm test:scripts`、`pnpm lint`（`oxlint`）、`pnpm format:check`（`oxfmt`）、`pnpm check:domains`、`pnpm validate:package`、`pnpm api:check`（`@microsoft/api-extractor` 対 `packages/react/etc/public-api.d.ts`）、`pnpm size:check`、`pnpm readme:check`、`pnpm check:local-engine`、`pnpm check:html-sinks`、`pnpm check:engine-usage`、`pnpm check:internal-leak`、`pnpm check:file-names` を実行します。
2. **追加 RC ゲート**: `pnpm validate:tree-shaking`（Vite DCE 検証）、`pnpm test:browser`（Vitest browser + Playwright）、`pnpm compat`（React/TypeScript 互換性マトリクス）、`pnpm bench`（core + React ベンチマーク）、および `pnpm release:check`（`scripts/publish.ts` での tarball とマニフェスト検証）。

### 7.2 Known Phase 13 Gaps & Trade-offs

- **手動スクリーンリーダー & IME マトリクス未実施:** [`docs/specs/a11y-matrix/a11y-matrix.ja-JP.md`](../a11y-matrix/a11y-matrix.ja-JP.md) は NVDA、JAWS、VoiceOver（macOS/iOS）、TalkBack、および Safari/Firefox の CJK + ベトナム語 Telex IME シナリオを `not run` ステータスとして記載しています。
- **ハイドレーションマトリクス未完了:** ルート [`README.md`](../../../README.md) には、`v1.0.0-beta.1` において手動スクリーンリーダーおよび SSR ハイドレーションマトリクスが完了していないことが記載されています。
- **Chrome 限定のブラウザテスト:** `packages/react/tests/browser/grid.browser.test.tsx:91` は `it.skipIf(!navigator.userAgent.includes("Chrome"))` を使用しています。
- **キーボードとポインターのトレードオフ:** `Tab`/`Shift+Tab` はデフォルトでグリッド内にクランプされます（`tabBehavior: "exit"` はオプトイン）；ポインタードラッグ時の自動スクロールは `useDataGridAutoScroll` によるオプトインです。

---

## 8. Discrepancies & Follow-ups

初期監査で以下の不一致が確認され、**是正済み**です（マルチアダプター `1.0.0-beta.1` ポリシー）：

1. **`scripts/check-local-engine.ts` 対 `packages/react/package.json` および `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` はいずれかのパッケージが `peerDependencies` に `@zealakit/ui-engine` を記載していると失敗し、`packages/react/package.json:54`、`.changeset/ui-engine-peer.md`、および `scripts/validate-package.ts:206-210`（`peerDependencies` に `@zealakit/ui-engine` を要求する）と直接矛盾しています。さらに、`packages/vue`、`packages/svelte`、`packages/vanilla` は `src/` で `@zealakit/ui-engine` をインポートしているにもかかわらず、`peerDependencies` ではなく `devDependencies` にのみ記載しています。
2. **`scripts/check-engine-usage.ts` が `packages/dom/src` に `@zealakit/ui-engine` を要求**: `scripts/check-engine-usage.ts:5` は `REQUIRED_PACKAGES` に `"dom"` を含めていますが、`packages/dom/src` には `@zealakit/ui-engine` のインポートがゼロです。
3. **Vue / Svelte / Vanilla アダプターの公開可能性**: `AGENTS.md`（24、31、61 行目）および `.changeset/README.md` は `@zealakit/datagrid-react` のみが公開可能で Vue/Svelte はプライベート/非公開であると記述している一方、`packages/{vue,svelte,vanilla}/package.json` は `"private": false`、`"version": "1.0.0-beta.1"`、`"publishConfig": { "access": "public" }` を設定しており、`scripts/validate-package.ts:159-160` は Vue と Svelte が公開可能でなければならないとアサートし、`scripts/publish.ts:8-13` は 4 つのアダプターすべてをパッケージ/公開し、`artifacts/` には 4 つすべての `1.0.0-beta.1.tgz` tarball が含まれています。
4. **ルート `README.md` の「Scope and limitations」が実装済み機能に追従していない**: `README.md:115-118` は組み込みのソート、フィルタリング、ページネーション、仮想化、HTML クリップボード、フィルハンドルが存在しないと記述していますが、これらすべてが `packages/react/src/index.ts` に実装・エクスポートされています。
5. **`packages/core/README.md` にエラーコード `DG0012` が欠落**: `packages/core/src/foundation/errors.ts:17` は `DG0012`（無効な行パッチ順序、`packages/core/src/view/row-patch.ts:56,63` でスロー）を定義していますが、`packages/core/README.md:375-387` は `DG0011` で止まっています。
6. **`packages/core/README.md` のモジュール表が不完全**: `packages/core/README.md:32-45` は 12 個のドメインフォルダのみを記載し、`packages/core/src/`、`packages/core/package.json`、`scripts/check-domains.ts` に存在する 6 個のアクティブなフォルダ（`row-model`、`columns`、`rows`、`fill`、`data-source`、`serialization`）を記載漏れしています。
7. **`AGENTS.md` および `packages/core/README.md` のケーパビリティモデルの表現**: `AGENTS.md:31-32,211` および `packages/core/README.md:425-426` は disabled/read-only ケーパビリティモデルが存在しないと記述していますが、`capabilities`、`isCellEditable`、`setCapabilities`、`aria-readonly` は `packages/core/README.md:77-119` および `packages/react/CHANGELOG.md:38-45` に実装・文書化されています（独立した `disabled` 状態/ARIA モデルのみが存在しません）。
8. **Prebuilt `DataGrid` の非推奨 `grid` prop エイリアス**: `AGENTS.md:161-163` は `DataGrid` の非推奨 `grid` エイリアスに言及していますが、`packages/react/src/components/prebuilt/data-grid.tsx` および `props-types.ts` は `instance` のみを受け付けます。
