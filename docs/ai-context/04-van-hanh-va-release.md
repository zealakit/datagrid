# Zealakit Data Grid — Kiểm thử, Benchmark, Release và FAQ

> Tài liệu vận hành dự án: cách verify, số liệu hiệu năng, trạng thái phát hành, giới hạn,
> roadmap và các câu hỏi thường gặp.

---

## 1. Triết lý kiểm thử

- Test hành vi, không test implementation detail.
- Core test chạy **Node, không DOM**; React test dùng **jsdom**.
- File test nằm cạnh code: `*.test.ts` (Core) / `*.test.tsx` (React).
- Mỗi invariant quan trọng phải có test:
  - identity/duplicate ID;
  - granular subscription (cell không liên quan không notify/rerender);
  - editing lifecycle + async race;
  - keyboard/IME/editor ownership;
  - range membership/notification;
  - clipboard plan/atomicity/codec;
  - history conflict/stack movement;
  - capabilities;
  - dynamic view clamp/cancel;
  - focus/virtualization cleanup;
  - Strict Mode/dispose.

### 1.1 Số liệu hiện tại (đã chạy `pnpm test`)

```text
Test Files  49 passed (49)
Tests       657 passed (657)
Duration    ~3.4s
```

Phân bố:

| Khu vực                         | Test file | Test case (xấp xỉ/theo grep) |
| ------------------------------- | --------- | ---------------------------- |
| `packages/core`                 | 17        | ~313                         |
| `packages/react`                | 28        | ~297                         |
| playground unit (advanced-grid) | 4         | ~47                          |

> Con số `657` là kết quả thực tế của `pnpm test` tại thời điểm tổng hợp. Các con số trong
> `RELEASE_READINESS.md` (580 test/41 file) là mốc trước khi Simple API được thêm.

### 1.2 E2E

- Playwright Chromium, chạy Vite playground ở `127.0.0.1:4173`.
- `e2e/` hiện có **57 test declaration** trong 5 file:
  - `playground.spec.ts` — Advanced hooks, keyboard, editing, validation, virtualization, a11y,
    range, clipboard, history, custom editors, Components API, Excel/polished demos.
  - `advanced-grid.spec.ts` — featured demo: edit nhiều kiểu dữ liệu, filter/sort app-owned,
    frozen, auto-fit, resize, capability off, context menu, clipboard, select all.
  - `simple-grid.spec.ts` — Simple API render/rerender, editor mặc định/custom, feature
    recreation, customization, clipboard/history.
  - `ecosystem.spec.ts` — Advanced + Excel tabs, theme, alignment, multi-select.
  - `native-clipboard.spec.ts` — copy/paste bằng shortcut native.
- Trạng thái: E2E **không chạy lại** trong phiên tổng hợp này; `RELEASE_READINESS.md` ghi nhận
  52 E2E pass trước khi thêm Simple API. Cần chạy `pnpm e2e` trước khi release.

### 1.3 Test theo khu vực

**Core**

- `identity.test.ts`: address equality, SameValueZero, duplicate rejection.
- `store.test.ts`: state snapshot, selection, subscription, no-op, re-entrancy, dispose.
- `editing.test.ts`: session transitions, validation/commit, async guards, error phases.
- `keyboard.test.ts` / `keyboard-intent.test.ts` / `keyboard-navigation.test.ts`: command
  resolution, preventDefault policy, navigation, commit-before-navigate, range extension.
- `range.test.ts`: set/extend/collapse/clear, bounds/direction, membership notification.
- `clipboard.test.ts` / `clipboard-codec.test.ts`: TSV, plans, atomicity, codec, limits.
- `history.test.ts`: operation recording, undo/redo, conflict, limit, no-op/fail.
- `capabilities.test.ts`: read-only, per-cell, clipboard flags, undo blocking.
- `sizing.test.ts` / `headers.test.ts`: constraints, sessions, labels/config.
- `view.test.ts`: updateView atomicity, clamp/clear, editing cancel, sizing pruning, notification.
- `navigation.test.ts`: order, lookup.
- `stress.test.ts`: 10k subscribers/ranges, no quadratic behavior.

**React**

- `activation.test.tsx`, `editor.test.tsx`, `focus-manager.test.ts`: activation modes, focus,
  virtualized remount, timeout, stale pending.
- `hooks.test.tsx`, `view.test.tsx`: snapshot stability, granular render.
- `keyboard.test.tsx`: DOM normalization, IME, editor claims, history shortcut.
- `range.test.tsx`: pointer/shift, cleanup, no competing click path.
- `clipboard.test.tsx`, `clipboard-codec.test.tsx`: events/cache/codec.
- `history.test.tsx`: shortcuts, conflicts, batch.
- `context-menu.test.tsx`: built-ins, custom actions, execution guard.
- `announcements.test.tsx`, `frozen-layout.test.tsx`, `sizing.test.tsx`, `headers.test.tsx`,
  `a11y.test.tsx`, `components.test.tsx`, `virtualized.test.tsx`.
- `simple-*.test.tsx`: columns/features/editors/customization/SSR/type fixtures.
- `ssr.test.tsx`: render server, không layout-effect warning.

**Playground unit**

- `model`, `view-model`, `layout`, `grid-interactions`: logic filter/sort/frozen/pin/dismiss.

---

## 2. Commands

```bash
pnpm install
pnpm dev                 # playground Vite (127.0.0.1:5173)
pnpm lint                # Biome lint
pnpm format              # format (double quotes, 2 spaces, 100 cols)
pnpm format:check
pnpm typecheck           # packages + playground + scripts + tooling
pnpm test                # Vitest (core + React + playground unit)
pnpm build               # Rslib package builds
pnpm build:playground
pnpm e2e                 # Playwright Chromium
pnpm bench:core          # Node/Vitest benchmark
pnpm bench:react         # Playwright browser benchmark
pnpm validate:package    # metadata/declaration/tarball checks
pnpm clean
pnpm changeset
pnpm release             # manual, cần authorization
pnpm release:beta
```

Cài Chromium một lần:

```bash
pnpm exec playwright install chromium
```

Repo có `.playwright-browsers/` local; config tự set `PLAYWRIGHT_BROWSERS_PATH` nếu tồn tại.

---

## 3. CI

`.github/workflows/ci.yml`:

- Job `verify`: install frozen lockfile → lint → format check → typecheck → test → build →
  build playground → validate package.
- Job `e2e` (needs verify): install Chromium + deps → `pnpm e2e`.
- Chỉ validation; **không publish**, không tag, không token.
- Node 22.12.0, pnpm 12.14.0, Ubuntu.

Release thủ công:

```bash
pnpm release        # latest
pnpm release:beta   # beta tag
```

---

## 4. Benchmark

### 4.1 Phương pháp

- **Core:** 10.000 rows × 10 columns; 10k cell subscribers cho case lớn; history tắt trừ case
  history; warm-up; báo median/p95/mean; `performance.now()`; không assert trong CI.
- **React:** 100/1.000/10.000 rows, non-virtual/virtual; virtual window 60 rows (120 cells);
  mỗi cell có render counter; reset trước mỗi phép đo; 2× `requestAnimationFrame` (cộng ~30ms
  frame floor); benchmark page riêng, không nằm trong package.
- Môi trường tham chiếu: macOS Apple M1 Pro, Node 26.5.1, Chromium 1.65.0, React 19.3.1,
  Vite dev mode.

### 4.2 Core — kết quả cuối (`core-final.log`)

| Benchmark                            |                 Median |       p95 |
| ------------------------------------ | ---------------------: | --------: |
| Create store                         |                1.19 ms |   1.50 ms |
| Read state/selection/range           |              0.0002 ms | 0.0002 ms |
| Active/selected update               |              0.0009 ms | 0.0033 ms |
| Subscribe/unsubscribe 10k cells      |                2.81 ms |   7.05 ms |
| Edit commit with 10k subscribers     |              0.0038 ms | 0.0075 ms |
| Start edit + draft + cancel          |              0.0012 ms | 0.0024 ms |
| Arrow navigation                     |               0.061 ms |  0.117 ms |
| Tab navigation                       |               0.117 ms |  0.135 ms |
| Set/clear full range, no subscribers |               0.002 ms | 0.0032 ms |
| Query membership ×1M                 | 39.8 ms (~40 ns/query) |         — |
| Full range with 10k observed cells   |            **5.83 ms** |   5.85 ms |
| Serialize TSV 100×10                 |               0.076 ms |  0.098 ms |
| Parse TSV 100×10                     |               0.117 ms |  0.144 ms |
| Copy payload 100×10                  |               0.174 ms |  0.299 ms |
| Plan paste 100×10                    |               0.076 ms |  0.092 ms |
| Apply paste 100×10                   |               0.083 ms |  0.108 ms |
| Paste + undo + redo 20×10            |               0.023 ms |  0.047 ms |

### 4.3 Tối ưu dedupe

Trước: `getAffectedCells` dùng `Array.some` → quadratic khi range/paste lớn.

| Case                               |    Before |   After | Cải thiện |
| ---------------------------------- | --------: | ------: | --------: |
| Full range with 10k observed cells | 950.93 ms | 5.83 ms |     ~163× |

Cách sửa: ordered two-level `Map<rowId, Set<columnId>>`, giữ first-seen order.

### 4.4 React — render invariants

| Scenario               | Initial render | Mounted cells | Update median | Renders | Unrelated renders |
| ---------------------- | -------------: | ------------: | ------------: | ------: | ----------------: |
| 100 rows non-virtual   |        17.1 ms |           200 |       30.8 ms |       2 |                 0 |
| 1.000 rows non-virtual |        80.6 ms |         2.000 |       31.7 ms |       2 |                 0 |
| 10.000 rows virtual    |         9.0 ms |           120 |       31.1 ms |       2 |                 0 |
| 1.000 rows virtual     |         8.9 ms |           120 |       31.1 ms |       2 |                 0 |

Render count:

| Operation             | Renders |
| --------------------- | ------: |
| Selection update      |       2 |
| Range set 51×2        |     102 |
| Editor start          |       1 |
| Editor commit         |       1 |
| Undo                  |       1 |
| Redo                  |       1 |
| Virtual window change |     120 |

### 4.5 Ngân sách / ngưỡng

Hard gates (đúng đắn, không phải wall-clock):

- Single-cell update: target render, **0 unrelated**.
- Draft-only: không rerender cell.
- 51×2 range: 102 cell render.
- History/clipboard: một logical operation.
- Core large-range notification không quadratic.

Soft budgets (cùng máy):

- Core full range 10k observed: < 20 ms median.
- Core edit commit 10k subscribers: < 1 ms.
- Arrow/Tab: < 1 ms.
- TSV 100×10 serialize/parse: < 1 ms.
- React 10k virtual initial render: < 100 ms.
- Regression > 2× Core hoặc > 1.5× browser (ngoài frame floor) → điều tra.

---

## 5. Trạng thái release

### 5.1 Kết luận

**READY WITH KNOWN LIMITATIONS** — `RELEASE_READINESS.md`, chuẩn bị 2026-11-10.

- Không còn blocker code/package/declaration/consumer-install/SSR/test.
- Còn 3 cổng quy trình bên ngoài:
  1. GitHub-hosted CI xanh trên commit release.
  2. Maintainer cho phép publish/tag v1.0.0.
  3. Chấp nhận các giới hạn accessibility/hydration thủ công.

### 5.2 Đã verify

- `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:playground`,
  `pnpm validate:package`, `pnpm e2e` (theo release readiness).
- Tarball `zealakit-datagrid-react-1.0.0.tgz` (~148 KB compressed):
  - chỉ `dist/index.js`, `dist/index.d.ts`, `dist/index.js.map`, README, LICENSE, package.json;
  - không dependencies; React peer.
- Consumer ngoài workspace:
  - TypeScript `NodeNext` strict resolve từ tarball;
  - client mount/selection/subscription jsdom với React 18.3.1 và 19.3.1;
  - SSR hooks + Components API;
  - React 18/19 SSR không còn warning layout-effect.
- SSR OK; **hydration chưa verify**.

### 5.3 Known limitations

- Không pointer drag auto-scroll; app owns scroll container/virtualizer.
- Không built-in virtualization.
- Không multi-range, fill handle, HTML/Excel clipboard, sorting/filtering, aggregation, formulas,
  collaborative/persistent history, resize history.
- Frozen layout giả định một header row; app owns sticky CSS/background; row-header gutter chưa
  modeled đầy đủ.
- Double-click activation dùng native timing; mode cố định lúc tạo; Shift+Click vẫn immediate;
  drag bắt đầu khi sang cell khác; không kết hợp double-click + drag.
- Context menu presentation/positioning/keyboard/Escape/outside-click do app.
  Built-in clipboard cần `navigator.clipboard`; permission fail trả result failed.
- Announcements default dùng ID/vị trí; label đẹp cần formatter.
- Edit completion announcement generic; muốn chính xác cần app callback.
- Manual screen-reader matrix (VoiceOver/NVDA/JAWS) và real IME/browser matrix chưa đầy đủ.
- Hydration chưa verify.
- Source map chứa Core source content (vì bundle).
- CI GitHub và publish authorization là external gates.

### 5.4 Deferred (v2+)

Multi-range, fill handle/autofill, HTML/rich/Excel clipboard, sorting/filtering built-in,
aggregation/formula, built-in virtualizer, collaborative editing, persistent history,
Vue/Svelte adapters, resize history.

### 5.5 Quyết định còn mở

- **ADR-0006:** editor layer placement — hiện per-cell slot; floating layer tương lai.
- **ADR-0007:** TanStack Table adapter — deferred.
- **Tab** vẫn là grid navigation key (tradeoff accessibility).
- Chưa có “disabled/read-only capability system” đầy đủ (khác với read-only hiện tại).

---

## 6. Versioning & changesets

- Chỉ `@zealakit/datagrid-react` publishable.
- Changeset hiện có (chưa release):
  - `simple-data-grid-foundation` (minor): managed DataGrid, typed accessor columns, empty state,
    initial selection, `onGridReady`.
  - `simple-data-grid-features` (minor): feature flags, `onCellsChange`, committed-value history.
  - `simple-data-grid-editors` (minor): default editors text/number/select/date/boolean + typed
    custom editor/validation.
  - `simple-data-grid-customization` (minor): cell/header content + safe props + row props/row
    header.
  - `simple-data-grid-dx-validation` (patch): table prop tightening, docs, read-only/formatting
    examples, clipboard/history browser coverage.
- Changelog `1.0.0` đã có các mục lớn: auto-fit, context menu, activation mode, command APIs,
  dynamic view, capabilities, spreadsheet navigation, codecs, announcements, frozen layout.
- Chưa publish/tag; không chạy `release` nếu chưa được phép.

---

## 7. Tài liệu và ngôn ngữ

- Root: `README.md` (EN), `README_VI.md`, `README_CN.md`.
- React: `packages/react/README.md` (EN, chi tiết nhất), `README_VI.md`, `README_CN.md`.
- Core: `packages/core/README.md`.
- Thiết kế Simple API: `SIMPLE_API_DESIGN.md` (1953 dòng, phân tích DX + kiến trúc + phases).
- Agent: `AGENTS.md`, `CLAUDE.md`, `.agent/SKILL.md`, `.agent/skills/*`.
- Release: `RELEASE_READINESS.md`.
- Benchmarks: `benchmarks/README.md` + log.
- Bộ tài liệu này: `docs/ai-context/`.

### Doc drift cần biết

1. `AGENTS.md`/`CLAUDE.md`/`.agent` ghi Phase 13 beta.1, trong khi package là `1.0.0`.
2. `packages/react/README.md` mục “Not included” vẫn liệt kê “read-only/disabled capability model”,
   nhưng capability model đã có (read-only, per-cell editable). Đây là câu cũ.
3. README React có hai mục “9.1” (auto-fit và toolbar/context-menu) — lỗi đánh số, không phải
   hai feature trùng.
4. README nói “Không có component `<DataGrid />` render bảng” ở phần headless, nhưng Simple API
   (`<DataGrid>`) thì có — cần phân biệt Advanced (headless thuần) vs Simple (managed).
5. `RELEASE_READINESS.md` số test/E2E thấp hơn hiện tại vì Simple API thêm sau.
6. Một số tài liệu nói “history disabled nếu không có batch handler”; thực tế Core vẫn báo
   `enabled` theo options, nhưng `record`/`undo` cần `commitCellChanges` — dùng ngôn ngữ
   “cần batch callback để hoạt động”.

---

## 8. Quy ước code & đóng góp

### 8.1 Naming/layout

- **Kebab-case** cho mọi file/folder nguồn, kể cả `.tsx` (`data-grid-editor.tsx`).
- **PascalCase** cho React component (`DataGridEditor`); **camelCase** cho hook/function
  (`useDataGridCell`).
- TypeScript only; không thêm `.js`/`.mjs` source. Script dùng `.ts` +
  `node --experimental-strip-types`.
- `type` alias, không `interface` (trừ ambient declaration merging).
- `import type` cho type-only import.
- Entry point package là `src/index.ts`; test đặt cạnh code.
- Playground dùng alias `@/*` → `src/*`; không thêm layer rỗng.

### 8.2 Formatting

- Biome là nguồn sự thật: double quotes, 2 spaces, 100 cột.
- `pnpm format` ghi; `pnpm format:check` kiểm.
- `.changeset/` được loại khỏi Biome để không phá frontmatter.

### 8.3 Boundary rules

- Core private, framework-agnostic, DOM-free; adapter → Core, không ngược lại.
- Core là `devDependency` của React, được bundle.
- React external trong build.
- Public declaration không chứa Core path.
- Không expose Core store/type qua public React type.
- Không dùng index cho state bền vững.
- Không thêm second store cho selection/range/clipboard/history.
- Không mutate rows trong Core; mọi write qua callback app.
- Không commit on blur/unmount.
- Không thêm virtualizer dependency; dùng `scrollToCell`.
- Không tự sinh ARIA label/count/disabled state.
- Không thêm feature ngoài scope nếu chưa được yêu cầu.

### 8.4 Changeset

- Chỉ React package publishable; thêm changeset cho thay đổi user-visible.
- `pnpm changeset`; không chạy `version-packages`/`release` khi chưa được phép.
- Simple API hiện có 5 changeset chờ.

### 8.5 Trước khi kết thúc một thay đổi

1. `pnpm typecheck`
2. `pnpm test`
3. `pnpm build`
4. `pnpm build:playground`
5. `pnpm e2e` nếu đổi runtime UI/behavior
6. `pnpm validate:package`
7. Kiểm tra declaration không chứa Core; runtime import React + chứa Core.
8. Kiểm tra tarball consume được, không cần Core/virtualizer.
9. Kiểm tra a11y/focus fallback/range/pointer/clipboard/history/perf invariants.
10. Chạy benchmark nếu đổi hot path.

---

## 9. Roadmap / hướng mở rộng (không phải cam kết)

### Ngắn hạn (trước publish)

- Chạy lại E2E + CI thật.
- Rà soát declaration bundle sau Simple API.
- Quyết định version cho Simple API (1.1.0?) và cập nhật README/changelog.
- Manual a11y (screen reader) + hydration verification nếu muốn claim.
- Có thể bổ sung `context menu` vào Simple API như prop/feature (hiện chỉ Advanced hook).

### Trung hạn

- Vue/Svelte adapter thực sự (cùng Core contract).
- Floating editor layer (ADR-0006).
- Multi-range, fill handle.
- HTML/rich clipboard formats.
- Resize history / persistent history.
- Built-in virtualization? (hiện app-owned; nếu làm phải giữ contract `scrollToCell`).

### Dài hạn

- Sorting/filtering/pagination/grouping tích hợp (hoặc adapter TanStack Table).
- Aggregation/formula engine.
- Collaborative editing.
- Theme/styled layer tùy chọn.

---

## 10. FAQ — câu hỏi thường gặp

### 9.1 Dự án này là gì?

Một headless data grid: engine framework-agnostic + adapter React. Ứng dụng giữ markup/CSS/data/
editor; thư viện giữ state tương tác (selection, editing, keyboard, clipboard, history, sizing).

### 9.2 Có phải một component bảng dựng sẵn?

Không ở Advanced API. Simple API có `<DataGrid>` managed, nhưng vẫn là lớp composition trên cùng
instance, không phải grid thứ hai.

### 9.3 Cài package nào?

`npm install @zealakit/datagrid-react`. Không cần cài Core; Core được bundle.

### 9.4 Có hỗ trợ Vue/Svelte chưa?

Chưa. `packages/vue`, `packages/svelte` là skeleton private.

### 9.5 Có sorting/filtering không?

Không. Ứng dụng tự tính rows/columns rồi gọi `updateView`. Playground Advanced demo minh hoạ
app-owned filter/sort.

### 9.6 Có virtualizer không?

Không. Adapter cung cấp `virtualization.scrollToCell` + `focusTimeoutMs`; app tự windowing.

### 9.7 Làm sao sửa dữ liệu?

Trong `commitEdit` (một cell) hoặc `commitCellChanges` (batch). Grid không bao giờ mutate rows.

### 9.8 Tại sao editor không tự commit khi blur?

Thiết kế “explicit completion”: tránh mất dữ liệu/commit ngoài ý muốn khi scroll/unmount.
Editor phải gọi `commit()`/`cancel()`.

### 9.9 Tại sao selection thay đổi bị throw khi đang edit?

Để bảo vệ session/draft. Phải commit hoặc cancel trước.

### 9.10 Tab có thoát khỏi grid không?

Không. Tab là grid navigation key (commit + move). Đây là tradeoff có chủ đích; app có thể thêm
nút exit.

### 9.11 `aria-activedescendant`?

Không dùng. Grid dùng real DOM focus + roving tabindex.

### 9.12 Làm sao biết cell nào render lại?

Dùng `useDataGridCell`; snapshot gồm `dataVersion`; broad state chỉ cho toolbar/status.

### 9.13 Clipboard dùng format gì?

TSV `text/plain`, có quote/escape. Codec theo cột cho number/boolean/select/date.

### 9.14 Cut có validate không?

Không. Cut capture payload rồi clear bằng batch; paste mới validate (`validateCellChange`).

### 9.15 Undo có revalidate không?

Không. Undo/redo conflict-check giá trị hiện tại rồi restore; không chạy lại validation.

### 9.16 History lưu gì?

Chỉ affected cells với previous/new values; không snapshot toàn grid. Một operation cho mỗi
edit/cut/paste/clear thành công.

### 9.17 Có hỗ trợ read-only không?

Có: `capabilities.editable:false`, `selectable`, `rangeSelectable`, clipboard flags,
`isCellEditable`. Không có `aria-disabled` tự động.

### 9.18 Có sticky/frozen không?

Có helper `useDataGridFrozenLayout` trả style sticky; app sở hữu scroll container/CSS.

### 9.19 Có context menu UI không?

Không. `useDataGridContextMenu` trả state/actions/execute; app render menu.

### 9.20 Có announcements không?

Có hook optional `useDataGridAnnouncements`; default message dùng ID, app custom format.

### 9.21 Đã publish chưa?

Chưa. 1.0.0 đã build/validate local; còn CI + authorization. Simple API còn chờ changeset release.

### 9.22 SSR/hydration?

SSR đã verify (React 18/19). Hydration chưa verify.

### 9.23 Có benchmark không?

Có: `pnpm bench:core`, `pnpm bench:react`; kết quả trong `benchmarks/README.md`; render invariants
là gate chính, không phải wall-clock CI.

### 9.24 Muốn thêm framework adapter thì bắt đầu ở đâu?

Đọc `packages/core/README.md` + phần 18 của `02-kien-truc-core.md`; giữ Core private/DOM-free;
adapter sở hữu public types, DOM/focus/clipboard, snapshot stable.

### 9.25 Tại sao dùng `type` alias, không `interface`?

Quy ước repo: `type` alias (trừ ambient declaration merging), `import type`, kebab-case file,
PascalCase component, camelCase hook/function, TypeScript only.

---

## 11. Nguồn sự thật (source of truth)

Khi trả lời về dự án, ưu tiên:

1. **Code đang chạy** trong `packages/core/src`, `packages/react/src`.
2. `packages/core/README.md` (engine contract).
3. `packages/react/README.md` (adapter guide/API).
4. `RELEASE_READINESS.md` (trạng thái release).
5. `README.md` / `README_VI.md` (positioning/status).
6. `SIMPLE_API_DESIGN.md` (thiết kế Simple API).
7. `AGENTS.md` / `.agent/*` (quy ước contributor — có thể lệch version).

Nếu tài liệu mâu thuẫn với code, **code thắng**; nếu câu hỏi về trạng thái publish, dùng
`RELEASE_READINESS.md` + package.json.

---

## 12. Đọc tiếp

- Tổng quan: [`01-tong-quan.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/01-tong-quan.md)
- Core: [`02-kien-truc-core.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/02-kien-truc-core.md)
- React/API: [`03-react-adapter.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/03-react-adapter.md)
- Context pack: [`chatgpt-context-pack.vi.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/chatgpt-context-pack.vi.md)
