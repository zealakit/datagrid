# @zealakit/datagrid

[English](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.en-US.md) | [Tiếng Việt](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.vi-VN.md) | [中文](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.zh-CN.md) | [Русский](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ru-RU.md) | [Español](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.es-ES.md) | [日本語](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.ja-JP.md) | [ລາວ](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.lo-LA.md) | [Français](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.fr-FR.md) | [Deutsch](https://github.com/zealakit/datagrid/blob/main/docs/packages/core/overview.de-DE.md)

フレームワーク非依存のヘッドレスな Zealakit Data Grid (Zealagrid) コアエンジンです。ここには DOM、React、Vue、Svelte は含まれず、状態（state）、コマンド、購読（subscriptions）のみが存在します。

## Installation

```bash
pnpm add @zealakit/datagrid
```

フレームワークアダプター（`@zealakit/datagrid-react`、`@zealakit/datagrid-vue`、`@zealakit/datagrid-svelte`、または `@zealakit/datagrid-vanilla`）を使用する場合は、アダプターおよび `@zealakit/ui-engine` とともに `@zealakit/datagrid` をインストールしてください。

## What it is

`createGridStore(options)` はインスタンスごとのストアを返します。アダプターはコマンドを呼び出してスナップショットを読み取り、操作状態が変化するとストアが購読者に通知します。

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

Core はドメインごとのフォルダーに整理されており、それぞれが `index.ts` を持ち、サブパス（`@zealakit/datagrid/<domain>`）として公開されています。`pnpm check:domains` がインポート方向を強制します。

| Folder | Responsibility |
| --- | --- |
| `foundation` | `CellAddress`、等価性判定、リスナーガード、`GridError` / `GridRangeError` コード |
| `view` | 列/範囲/ケーパビリティ型、ナビゲーション順序、セルモデル、範囲ジオメトリと境界フラグ |
| `store` | 共有カーネル：状態、通知パス、コミット状態トランザクション |
| `headers` | A/B/C 列ラベル、ヘッダー設定の正規化 |
| `sizing` | 安定 ID ベースの寸法、リサイズセッション、最小/最大ガード |
| `selection` | アクティブ/選択セル、範囲、行全体/列全体/全選択 |
| `editing` | 編集セッション、検証/コミットのオーケストレーション、バッチ変更型 |
| `history` | 操作ベースの元に戻す/やり直し（undo/redo） |
| `clipboard` | タグ付き TSV コーデック、コピー/切り取り/貼り付け/クリア計画 |
| `keyboard` | 正規化された `KeyboardInput` → `KeyboardResult`、キーバインド、`getKeyboardIntent`（DOM なし） |
| `modules` | 機能モジュール契約、制限付きモジュールカーネル、row-model ビュー段階パイプライン |
| `row-model` | ソート、フィルタリング、検索、グループ化、集計、ツリー、ページネーションモジュール |
| `columns` | 列の表示/非表示、並び順、固定、多段ヘッダーグループ、フレックス幅 |
| `rows` | チェックボックスによる行選択、詳細パネル、固定行、行 CRUD プランナー |
| `fill` | グループ化書き込み（`transaction`、`fill`、`replace`）、連続データ入力、セル単位エラー |
| `data-source` | サーバーブロックキャッシュ、LRU エビクション、プレースホルダー ID、楽観的書き込みオーバーレイ |
| `serialization` | RFC 4180 CSV エクスポート/インポートおよび信頼できないレイアウト状態のサニタイズ |
| `grid` | コンポジションルート（`createGridStore`）、`updateView`、実行時ケーパビリティ変更 |

## Invariants

1. **ID は論理的です。** `getRowId` と列 ID からの `{ rowId, columnId }` です。重複 ID は構築時に拒否されます。配列のインデックスは決して ID になりません。
2. **各1つずつ。** インスタンスごとに、アクティブセル、選択セル、生範囲、編集セッションはそれぞれ最大1つです。
3. **編集中の選択は凍結されます。** 編集中に選択や範囲を変更するとエラーがスローされます。
4. **下書きは `rows` に触れません。** セッションは `initialValue` / `draftValue` を保持し、`commitEdit`（またはバッチコールバック）のみがアプリケーションデータを書き込めます。
5. **検証してからコミット。** 検証は任意のコミットコールバックに先立って実行されます。検証に失敗すると、下書きを保持したままセッションが開いた状態になります。
6. **非同期結果はガードされます。** セッション ID、下書きリビジョン、またはインスタンスが変更された場合、遅延した検証/コミット結果は破棄されます。
7. **ノーオペレーションはサイレントです。** 同じ値を設定しても購読者への通知や `version` のインクリメントは行われません（ただし成功したクリップボードバッチはインクリメントします）。
8. **通知はセル単位です。** セル購読者は、そのセルのメンバーシップ、編集状態、またはデータバージョンが変化した場合にのみ発火します。
9. **Core は DOM フリーです。** イベント、フォーカス、ポータル、IME、クリップボードアクセスはありません。アダプターが変換を担います。
10. **単一のライター。** 行はアプリケーションコールバックを通じてのみ変更されます（切り取り/貼り付け/元に戻すを含む）。
11. **ビュー更新はアトミックです。** `updateView` は状態を変更する前に行/列モデル全体を検証します。重複 ID や無効な制約がある場合、以前のビューは変更されません。
12. **リスナーは分離されています。** 例外をスローするリスナーが他のリスナーをブロックすることはなく、遅延された選択コマンドは常に同じパス内でドレインされます。`onListenerError` がない場合は最初のエラー（または `AggregateError`）がパス後に再スローされます。ある場合はそこに報告され、何も再スローされません。Core は決してログを出力しません。
13. **2つのバージョン。** `version` はスナップショットの変更時に変化し、`dataVersion` はデータまたはビューが変化したときにのみ変化します（選択のみの変更では変化しません）。
14. **ケーパビリティが変更を制御します。** すべてのケーパビリティはデフォルトで有効です。グリッドレベルの読み取り専用およびセル単位の編集可否は、あらゆる変更パスの前にストアによってチェックされます。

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

解決されたケーパビリティは `getCapabilities()` から取得でき、編集可否は `isCellEditable(cell)` で照会できます。優先順位：

1. `editable: false` は `isCellEditable` に関係なく編集をブロックします。
2. `isCellEditable` はチェックごとに現在の行/列オブジェクトに対して評価されます。キャッシュされることはなく、例外をスローするリゾルバーは編集不可として扱われます。
3. `selectable` は選択コマンドを制御し、`rangeSelectable` はさらに範囲/ヘッダー選択を制御します。`rangeSelectable` のみが `false` の場合、単一セル選択は引き続き機能します。
4. クリップボードフラグは独立しています。コピーは編集可否を必要としませんが、切り取り/貼り付け/クリアは影響を受けるすべてのセルの編集可否を必要とし、アトミックに適用されます。

ブロックされた変更は明示的な結果（影響を受けるセルを含む `not-editable`、`disabled`）を返します。切り取り/貼り付け/クリアはバッチコールバックの前にすべてのターゲットセルをチェックするため、権限が混在していても部分的に書き込まれることはありません。グリッドが読み取り専用であるか、ターゲットセルが編集不可の場合、元に戻す/やり直しはブロックされ、履歴スタックは変更されません。ケーパビリティはインスタンスを再作成せずに実行時に変更できます：

```ts
store.setCapabilities({ editable: false }); // { status: "updated" | "unchanged" }
store.setCellEditabilityResolver(({ row }) => !row.locked); // or null to remove
```

`editable` を無効にするとアクティブな編集がキャンセルされ、`rangeSelectable` を無効にすると範囲が折りたたまれます。編集可否が反転した監視中のセルのみに通知され、状態購読者は新しい `version` を受け取ります。通知パス実行中にこれらを呼び出すと例外がスローされます。セル単位の権限は `updateView` にも追従し、編集中のセルが編集可否を失うと編集セッションはキャンセルされます。

## Cell range state

`getCellRangeInfo(cell)` は `{ inRange, isAnchor, edges }` を返します。`edges` は範囲の外周上にあるセルの辺を示します（範囲外では `null`）。メンバーシップ、アンカー、または辺のいずれかが反転したときにセル購読者に通知されるため、範囲の拡張は新しいメンバーと古い外周のみに触れ、内部には触れません。

## Keyboard

デフォルトのコード（正規化済み、DOM なし）：矢印キー、Shift+矢印（拡張）、Ctrl/Cmd+矢印（グリッド端へジャンプ、Shift で拡張）、Home/End および Ctrl/Cmd+Home/End（行/グリッドの先頭と末尾、Shift で拡張）、PageUp/PageDown（Shift で拡張）、Delete/Backspace（`clear-requested`、アダプターが `clearSelectedCells` を実行）、Shift+Space（行選択）、Ctrl/Cmd+Space（列選択）、Ctrl/Cmd+A（全選択）。通常の Space は引き続きタイプして編集（type-to-edit）を開始します。Tab、Enter、Escape、F2、および type-to-edit は固定です。

`KeyboardOptions.bindings` はインテントごとにコードをオーバーライドします（`DEFAULT_KEYBOARD_BINDINGS` に一覧があります）。指定されたインテントは与えられたコードに厳密にバインドされ、`null` で無効化されます。データ認識型の「次の非空セルへジャンプ」は実装されておらず、端への移動はグリッド境界まで移動します。

## Feature modules

`GridOptions.modules` は作成時に機能モジュールを合成します。モジュールは制限付きカーネル（スナップショットの読み取り、`notifyCells`、`touchDataCells`、書き込みロック下での `commitCellChanges`、生の可変マップなし）を受け取り、`{ api, getState?, subscribe?, deriveView?, onViewChange?, onDispose? }` を返します。`store.getModule(name)` で参照できます。名前は一意である必要があります（`DG0010`）。

行モデル段階（`deriveView`）には `filter | sort | group | paginate` の種類があります。リストされた順序に関係なく、その正規の順序で実行されます（`store.deriveRowOrder(rowIds)`）。同じ種類の段階が2つある場合は拒否されます（`DG0011`）。ナビゲーション順序は派生した表示ビューに自動的に従います。

## Row model: sorting, filtering, search, tree, pagination

行モデル機能はモジュール（`GridOptions.modules`）です。パイプラインは**ソース**行を所有し、固定順序の段階（filter → sort → group (tree) → paginate）を通じて**表示**行を派生させます。選択、範囲、クリップボード、履歴、仮想化は表示行のみを参照するため、第2の選択モデルは存在しません。表示順序は `updateView` と同じビュー更新を通じて適用され、選択のクランプや無効な範囲の折りたたみを行います。

```ts
createGridStore({
  rows,
  columns,
  getRowId,
  modules: [createSortingModule(), createFilteringModule(), createPaginationModule()],
});
```

- **Sorting**（`createSortingModule`）：複数列の `SortingModel`、安定ソート、実行ごとに行あたり1回のキー計算、`compareText`（`Intl.Collator`、数値対応）、`compareNumber`、`compareDate`、`compareBy`、および混合型の `autoCompare` コンパレーター。列オプションは `GridColumn.sort`（`sortable`、`comparator`、`value`、`undefined`、`descFirst`）にあります。`toggleSort` は asc → desc → none を循環します。`manual: true` はモデルを保存するだけです。
- **Filtering**（`createFilteringModule`）：列間の AND 条件とクイックフィルター。組み込みの `includesText`（大文字小文字・発音区別符号を区別しない）、`equals`、`notEquals`、`inSet`、`between`、`isEmpty`、`isNotEmpty`、`startsWith`、`regex`（長さ制限あり、不正なパターンは何も一致しない）、および `FilterExpression` ツリー（`filter.fn: "expression"`）。`getColumnFacets` は他のすべてのフィルターを通過した行に対する Excel スタイルの値と件数を返します。列オプション：`GridColumn.filter`。
- **Search**（`createSearchModule`）：フィルタリングではなく検索とハイライト。一致結果はナビゲーション順のセルアドレス（上限 `maxMatches`）で、`next`/`previous` でアクティブセルを移動します。
- **Tree**（`createTreeModule({ getParentId })`）：ツリー行は通常のデータ行です。兄弟行はソート順を維持し、`filterMode` は `keep-ancestors`（デフォルト）または `leaf-only` です。`flattenSubRows` はネストされたデータをフラットなリストに変換します。`getRowInfo(rowId)` は ARIA 用の depth、`canExpand`、`expanded`、`setSize`、`posInSet` を返します。
- **Pagination**（`createPaginationModule`）：フラット化された順序をスライスします。サーバーページング用には `manual: true` + `rowCount` を使用します。端点がページ外に出る範囲はアクティブセルに折りたたまれます。キーボードでページ境界を越えるとクランプされます（ページは切り替わりません）。
- **Grouping**（`createGroupingModule`）：1つ以上の列でグループ化し、集計（`GridColumn.aggregate`：`sum`、`avg`、`min`、`max`、`count`、`countDistinct`、または関数）と任意のフッターをサポートします。グループヘッダーとフッターは、インターン化された `GroupRowId`（`{ kind, path }`、同じパスは同一オブジェクトを返す）を持つ**合成行**です。Core はこれらをアプリケーションコールバックに渡さず、編集不可であり、貼り付けと切り取りはこれらをスキップし（`not-editable`）、コピーは表示テキスト（グループ化された列のグループキー、他の列の遅延計算・キャッシュされた集計値）を書き込みます。`getRowKind`、`getRowInfo`（深さ、ARIA カウント）、`getGroupChildren`、`getAggregate` がこれらを記述します。データセルを編集すると、その祖先グループの集計のみが無効化され、該当セルのみに通知されます。ソース行を置き換えると、ビュー適用後にそれらが更新されます。このモジュールは合成行が値を提供できるように Core が見る列をラップします（`store.getCellValue(cell)` で表示値を読み取ります）。ツリーモジュールとは組み合わせられません（どちらも `group` 段階であるため）。グループ化を使用すると、ビューの `rowId` は `GroupRowId` になる場合があります。

ルール：ソート/フィルター/展開コマンドは編集中に決して例外をスローしません。編集中の行は編集が終わるまで**その場に固定**され（`rowModel.deferReorderWhileEditing`、デフォルト `true`）、その後移動します。`rowModel.selectionOnHide` は `"clamp"`（デフォルト）または `"clear"` です。データ変更は、変更された列を読み取る段階のみを再実行します（ソートされていない列を編集しても再ソートされません）。非表示行はコピー/貼り付けから除外され、再び表示されるまで元に戻せません。`getRowSourceIndex(rowId)` と `getSourceRowCount()` はソース位置を公開します。未実装：`crossPageNavigation: "turn-page"`、集計値によるグループのソート、固定フッター（フッターは最終ページの最後の行です）。

## Column layout

`createColumnsModule`（`@zealakit/datagrid/columns`）は列ビュー `{ order, hidden, pinned: { left, right } }` と任意のヘッダー `groups` を所有します。パイプライン内の列段階であり、ホストはソース列を保持して表示列のみを Core に適用する（左固定、中央、右固定）ため、ナビゲーション、クリップボード、選択は単一の列モデルのみを参照します。コマンド（`setColumnHidden`、`toggleColumn`、`showAllColumns`、`moveColumn`、`setColumnOrder`、`pinColumn`）はステータス（`unchanged`、`unknown-column`、`not-hideable`、`not-reorderable`、`last-visible`）を返します。移動は列の固定グループ内にクランプされます。列は `hideable`、`reorderable`、`flex` を受け付け、`setContainerWidth` はユーザー幅が固定するまで残りの幅を `flex` 列に配分します。移動はビューを1回だけ再派生させ（`subscribeView`）、セル購読者には通知しません。

## Row features

`createRowsModule`（`@zealakit/datagrid/rows`、React では `rows()` としてインストール）は以下を追加します：

- **行選択**（チェックされたレコード、セル範囲とは別）：`{ mode: "include" | "exclude", ids }`。全選択は除外モード（O(1)、「〜以外すべて」）を使用します。`toggleRow`、`selectRows`、`selectRowRange`（表示順）、`selectAllRows({ scope })`、`getRowSelectionSummary`、行ごとの `subscribeRowChecked`。`isRowSelectable` と `mode: "single"` が尊重され、行選択をクリアしてもセル範囲には影響しません。
- **詳細行**：展開状態、`getDetailPanelId`（`aria-controls` 用）、`setRowDetailHeight`。パネルはナビゲーション行ではありません。
- **固定行**：上下の行をナビゲーション順の両端に配置するパイプラインの最終 `pin` 段階。
- **行操作**：`insertRows`、`deleteRows`、`duplicateRows`、`moveRows` は `commitRowChanges(ops)` を呼び出すプランナーです。Core は行を直接変更しません。成功した各操作は、モジュール独自の競合チェック付き元に戻すスタック（`undoRows`/`redoRows`、成功後にのみスタックが移動）の1エントリになります。ソートが有効な間は並び替えがブロックされます（`reorder-blocked-by-sort`、`allowReorderWhileSorted` がない限り）。

## Spreadsheet editing: grouped writes, fill, tiling, replace, HTML clipboard

- **グループ化書き込み**（`fill` ドメイン）：トランザクション、フィル、置換は単一のパスを共有します（書き込みロック、貼り付けと同様の検証、編集可否の再チェック、1回の `commitCellChanges`、1回の履歴操作、データ通知）。`transaction(fn, { label })` は `tx.set(cell, value)` をキューに入れ、履歴操作タイプは `"transaction"`、`"fill"`、`"replace"`（任意の `label` 付き）となります。検証中のデータ変更により書き込みは失敗します。失敗した書き込みの最後の検証エラーはセルごとに保持されます（`getCellError`、そのセルの次の書き込みでクリア）。
- **フィル**：`planFill(source, target, { mode })` → `applyFill(plan)`（プランは貼り付けと同様にバージョン/ID を保持）。ターゲットは結果の範囲全体であり、片側の1軸に沿ってソースを拡張する必要があります。`"series"` は線形数値、一定の日/月間隔の日付、末尾に数値のあるテキストを継続し、カスタムフックとして `column.fillSeries` を持ちます。それ以外はコピーします。`fillSelection("down" | "right")` は Ctrl+D / Ctrl+R です（`fill-down` / `fill-right` はオプトインのキーバインド）。
- **タイリング貼り付け**：`planPaste(data, undefined, { fill: "tile" })` は、ブロックの整数倍である選択範囲に対してブロックを繰り返します。
- **置換**：`search.replaceCurrent/replaceAll(text)` は1回のグループ化書き込みで実行されます。編集不可の一致は `skipped` で報告され、型付き列は `clipboardCodec.parse` で変換されます。デフォルトのショートカットはありません。
- **編集エルゴノミクス**：`enterDirection`（`"down"`、`"right"`、`"none"`）、および `commitEditToRange(sessionId)`（エディターでの Ctrl/Cmd+Enter）は、編集を開始した範囲に下書きを書き込みます。
- **HTML クリップボード**：`parseClipboardHtml` / `serializeClipboardHtml` は DOM なしで `<table>` サブセットを読み書きします（トークナイザー、テキストのみ、script/style スキップ、span は空セルに展開、Excel の `x:num`/`x:bool` および Sheets の `data-sheets-value` ヒントは型付き値に変換、TSV と同じサイズ制限）。

## Dynamic data view

`updateView({ rows?, columns? })` はストアを再作成せずに行や列のモデルを置き換えます。省略された次元は保持されます。

- **アトミック。** 重複 ID や無効なサイズ制約は状態変更前にエラーをスローします。
- **ID 優先。** 並び替えは `{ rowId, columnId }` を維持し、新しい ID はナビゲート可能になり、削除された ID はナビゲート不可になります。
- **`unchanged`** は、どちらの次元配列も異なる参照として渡されなかったことを意味します。同一要素の新しい配列は依然として更新ですが、実効 `getValue` 結果が変化した場合（`Object.is`）にのみセルに通知されます。
- **選択。** 有効なアクティブ/選択セルは保持されます。削除されたセルは以前の位置で最も近い生存行/列にクランプされ、結果は `clamped` を報告します。有効なセルが残らない場合、選択は `cleared` として報告されます。範囲は両方の端点が存在する場合にのみ保持され、それ以外の場合は折りたたまれ（生範囲は `null` になり）、新しい順序で境界が再計算されます。
- **編集。** 有効な編集中のセルは、行/列の置換や並び替えをまたいでセッションと下書きを保持します。編集中のセルを削除するとセッションがキャンセルされます。非同期検証/コミットが進行中に行または列オブジェクトが置き換えられた場合、古い結果が適用されないようにセッションがキャンセルされます。Core はビュー更新中に自動コミットすることは決してありません。
- **履歴。** 履歴は書き換えられたり破棄されたりしません。削除されたセルを対象とする操作は `invalid-cell` を返し、同じ ID を再導入すると通常の現在値競合チェックの下で再び操作可能になります。
- **サイズ。** 明示的な幅/高さは ID ごとに保持され、新しい制約にクランプされ、削除された ID 用に整理されます。新しい ID は設定されたデフォルト値を使用します。ヘッダーラベルと範囲境界は新しい順序から再計算されます。
- **通知。** 変更されたセルには新しいデータバージョンが付与され、変更されていないセルには通知されません。ラベル/インデックスが変更されるとヘッダー購読が発火します。範囲メンバーシップは並び替え、挿入、削除にわたって再計算されます。

ソート、フィルタリング、ページネーションは引き続きアプリケーション側で管理します。目的の行配列を計算して `updateView` を呼び出してください。

## Editing lifecycle

```
editing ──validateEdit──▶ validating ──ok──▶ committing ──ok──▶ (closed, change returned)
   ▲                          │                   │
   └──────── error ◀──────────┘                   └──▶ commit-failed (draft kept, retryable)
```

コミット結果は判別可能です：`committed`、`unchanged`、`validation-failed`、`commit-failed`、`invalid-session`、`superseded`、`commit-in-progress`。イベントバスはなく、成功結果が `EditChange` を運びます。

`Tab`/`Enter` は core で解決されます：最初にコミットし、結果が `committed` または `unchanged` の場合にのみナビゲートします。ナビゲーションは端でクランプされます。印字可能キーは `beginEdit` オプションを通じて1回だけ下書きをシードします。

Home/End は現在の行内で移動し、Ctrl/Cmd+Home/End はグリッド境界へ移動し、PageUp/PageDown は `pageRowCount`（デフォルト 10）だけ移動してクランプします。Shift バリアントは範囲を拡張します。`Ctrl` と `Meta` は等価であり、他の修飾キーはブラウザが所有します。ページサイズはアダプターが `handleKeyboardInput(store, input, { pageRowCount })` を通じて提供するため、Core はビューポート/DOM の知識を持ちません。

## Clipboard and history

- クリップボードデータは `{ kind: "value" | "empty" }` セルであり、TSV が唯一の外部形式です。
- 列は `clipboardCodec.serialize` / `clipboardCodec.parse` を提供できます。シリアライズされたテキストは切り取り/コピーテキスト用に生の値とともに運ばれ、外部テキストでは検証/コミットの前にパースが実行されます。空セルはクリア操作であり、パースされることはありません。コーデックの例外はコピー/切り取り/貼り付けを明示的に失敗させ、貼り付けはアトミックに保たれます。
- コピー/切り取り/貼り付けプランは id + `dataVersion` を保持するため、データ変更で古くなったプランや重複・実行中のプランは2回適用されるのではなく拒否されます。選択変更のみではプランは無効になりません。プランはコミット成功後にのみ適用済みとマークされるため、失敗したバッチは再試行できます（これは `commitCellChanges` がスロー時に何も書き込まないことを前提としています；アトミック性はアプリが所有します）。
- `planPaste(data, target?, { overflow })` は収まらないデータを拒否する（`"reject"`、デフォルト）か、収まる部分を貼り付けて残りを `plan.clipped` で報告します（`"clip"`）。`parseClipboardText(text, { mode: "lenient" })` は Excel/Sheets などの外部テキストを読み取ります（孤立した引用符はリテラル扱い）。デフォルトの `"strict"` モードは `serializeClipboardData` と往復一致します。重複キャッシュは有界であり、保持される ID はサポートされるアプリケーションライフサイクルをカバーします。
- 切り取りはまずペイロードをキャプチャし、次に**1回**の `commitCellChanges` バッチでソースをクリアします。
- `clearSelectedCells()` は切り取りと同じバッチ書き込みロックと履歴チャネルを使用しますが、クリップボードペイロードや検証はありません。1つの `clear` 操作を記録します。
- 履歴は影響を受けたセルの以前/新しい値を保存します（グリッドのスナップショットは保存しません）。1回の成功操作 = 1エントリであり、失敗、ノーオペレーション、キャンセルは記録されません。元に戻す/やり直しは `commitCellChanges` を再利用し、成功後にのみスタックを移動し、グリッド外で変更された値の上書きを拒否します。再検証は行いません。
- `history.recordCommittedValues` は、アプリケーションがコミットされたターゲット値をまだストアに反映していない場合（例：イミュータブルな React 状態更新）にその値を記録します。デフォルトは `false` で、Simple React API はこれを有効にします。

## Security notes

- `formulaGuard`（デフォルト `off`、`prefix-quote`、`strip`）は、`=`、`+`、`-`、`@`、タブ、または CR で始まるコピー/切り取り**テキスト**を書き換えます（スプレッドシート数式インジェクション対策）。数値は決してガードされず、型付き値はペイロードに残るため、内部のコピー→貼り付けは往復します。列ごとのオーバーライド：`clipboardCodec.formulaGuard`、呼び出しごと：`copySelection({ formulaGuard })`。
- `copySelection`、`createCutPlan`、`planPaste` はいずれも、作業を行う前に `maxCells`（デフォルト 100 000）を超えると `too-large` で拒否します。拒否された 1M セルのコピー/切り取り/貼り付けは 50 ms 未満で完了します。
- バリデーターとコミットハンドラーは第2引数 `{ signal }` を受け取ります（編集バリデーターは `context.signal`）。シグナルは破棄時にアボートされ、編集シグナルは下書きが置き換えられたときやセッション終了時にもアボートされます。貼り付け検証はデータ変更時にもアボートされます（その後貼り付けは `stale` を返します）。
- エラーメッセージに行/列 ID が埋め込まれることはありません（エラーコード表を参照）。

## Complexity notes

- 範囲変更は、フラグが変化した監視中のセルにのみ通知します。差分計算は、新旧矩形の対称差とその外周が監視中のセル数より小さい場合はそこを走査し、そうでなければ整数境界で監視中のセルをスキャンします：O(min(observed, changed region))。
- 長さ、ID、順序が変わらない場合、`updateView({ rows })` と `patchRows` は O(replaced rows) のパスをとります（オブジェクト同一性が変わらない行は `getRowId` で再読み取りされません）。それ以外の場合はマップを再構築します。したがって `getRowId` は行オブジェクトごとに安定している必要があります。
- `copySelection({ maxCells })` はデフォルトで 100 000 セルを超える選択を拒否します（`too-large`）。
- 貼り付け検証は小さなプール（`pasteValidationConcurrency`、デフォルト 16）または1回の `validateCellChanges` バッチ呼び出しでセルごとのバリデーターを実行し、データが変更されると `stale` で停止します。
- TSV パーサーは文字を追加するのではなく通常の範囲をスライスします。

## Errors and result vocabulary

状態/使用法の違反は、安定した `code` と `details` を持つ `GridError`（または不正な数値の場合は `RangeError` である `GridRangeError`）をスローします。メッセージに行/列 ID が埋め込まれることはなく、値は `details` に含まれます。

| Code | Meaning |
| --- | --- |
| `DG0001` | 重複した行 ID（`details.index`, `details.rowId`） |
| `DG0002` | 重複した列 ID |
| `DG0003` | ストアが破棄済み |
| `DG0004` | 通知パス中にコマンドが発行された |
| `DG0005` | 編集セッションがアクティブな間の選択変更 |
| `DG0006` | セルアドレスが存在しない |
| `DG0007` | 不明な行/列/ヘッダー ID |
| `DG0008` | 無効なサイズまたはサイズ制約 |
| `DG0009` | 無効なヘッダー設定 |
| `DG0010` | 重複したモジュール名 |
| `DG0011` | 同じ種類の2つのビュー段階 |
| `DG0012` | 無効な行パッチ順序 |

コマンド結果は1つのステータス語彙を使用します：`disabled`（ケーパビリティがオフ）、`not-configured`（ハンドラーが未設定）、`invalid-*`（不明な ID/セッション/プラン）、`in-progress`（書き込みロック保持中）、`stale`（データ変更）、`unchanged`（変更なし）。

## What core does not do

DOM、フォーカス、キーボードイベント、IME、クリップボードアクセス、レンダリング、仮想化/計測、ソート/フィルタリング/ページネーションアルゴリズム、データ永続化。ケーパビリティの_ポリシー_はアプリケーションに存在し、Core は状態変更に対するケーパビリティの_強制_を所有します。`updateView` はアプリケーションが計算したビューを受け取りますが、自ら計算することはありません。

## Design decisions

元の ADR から要約されています。「open」は決定が最終ではないことを意味します。

| # | Decision | Status |
| --- | --- | --- |
| 0001 | インデックスではなく安定したセル ID `{ rowId, columnId }` | Final |
| 0002 | イミュータブルなスナップショットを持つインスタンスごとのトランザクショナルストア | Final |
| 0003 | 編集セッションが下書き状態を所有、明示的なコミット/キャンセル | Final |
| 0004 | Core がロジックを所有し、アダプターが DOM/フォーカス/レンダリングを所有 | Final |
| 0005 | Core と DOM は公開パッケージ、アダプターはこれらを peer dependencies として宣言 | Final |
| 0006 | エディターレイヤー：現在はセルごとのスロット、将来はフローティングレイヤー | **Open** |
| 0007 | TanStack Table アダプター | **Deferred** |
| 0008 | Core 内での正規化されたキーボード入力とコマンド解決 | Final |
| 0009 | React アダプター境界：1つの外部ストア、プロバイダーなし | Final |
| 0010 | 仮想化はアプリ所有、アダプターはスクロール + フォーカスの要求のみ | Final |
| 0011 | `aria-activedescendant` を使わない実際のフォーカス + roving tab index | Final |
| 0012 | 範囲は選択スナップショット内に `{ anchor, focus }` として存在 | Final |
| 0013 | クリップボード計画は core、ブラウザイベントはアダプター、バッチ書き込みはアプリ | Final |
| 0014 | 競合チェック付きの操作ベース履歴、メモリ内のみ | Final |
| 0015 | 一括メモ化ではなくセルごとのデータバージョン | Final |
| 0016 | アトミックな動的データビュー、ID 保持、アダプター所有のソート/フィルタリング | Final |
| 0017 | ケーパビリティ制御された変更、現在のビューに対して解決されるセル単位の編集可否 | Final |
| 0018 | 列クリップボードコーデック、TSV が唯一の外部形式として維持 | Final |

同様に未確定：`Tab` はグリッドナビゲーションキーのまま（文書化されたトレードオフ）；編集可否/読み取り専用ケーパビリティ（`aria-readonly`）は実装済みで、個別の無効状態 ARIA モデルは延期されています。

## Testing and benchmarks

```bash
pnpm test        # core unit tests run in Node, without a DOM
pnpm bench:core  # 10k-row store/selection/range/clipboard scenarios
pnpm typecheck
```

通知パスを変更する場合は、変更前後のベンチマークと、無関係なセルが再レンダリングされないことを証明するテストが必要です。
