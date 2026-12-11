# Business Requirements Document (BRD) — Zealakit Data Grid (Zealagrid)

## 1. Document Metadata & Release Context

- **Sản phẩm:** Zealakit Data Grid (`zealakit-datagrid` / Zealagrid)
- **Gói công khai chính:** `@zealakit/datagrid-react` (`v1.0.0-beta.1`, giấy phép MIT, ESM, `"sideEffects": false`)
- **Các gói riêng tư được nhúng (vendored):** `@zealakit/datagrid`, `@zealakit/datagrid-dom` (được đóng gói vào `dist/vendor/{core,dom}` khi pack; không bao giờ phát hành riêng lẻ)
- **Các gói adapter cùng cấp:** `@zealakit/datagrid-vue`, `@zealakit/datagrid-svelte`, `@zealakit/datagrid-vanilla` (xem Mục 8 về trạng thái phát hành)
- **Peer dependencies bắt buộc:** `react` (`^18.0.0 || ^19.0.0`), `react-dom` (`^18.0.0 || ^19.0.0`), `@zealakit/ui-engine` (`^1.0.0-beta.1`)
- **Nền tảng runtime & workspace:** Node `>=22.12.0`, `pnpm@12.14.0`, mã nguồn thuần TypeScript (`^7.0.2`)
- **Giai đoạn vòng đời phát hành:** **Phase 13 — kiểm chứng ứng viên phát hành `v1.0.0-beta.1`** (chế độ prerelease đang bật trong [`.changeset/pre.json`](../../../.changeset/pre.json) với `"tag": "beta"`).

---

## 2. Product Vision & Positioning

Zealakit Data Grid là một **React data grid ưu tiên headless (headless-first) có đầy đủ khả năng bảng tính**. Bảng lưới sở hữu toàn bộ cơ chế tương tác bảng tính—danh tính ô logic, chọn ô, hình học vùng chọn, phiên chỉnh sửa, điều hướng bàn phím, clipboard, điền/thay thế, lịch sử undo/redo, pipeline hàng/cột dạng mô-đun và lập chỉ mục ảo hóa—trong khi mã ứng dụng giữ toàn quyền kiểm soát việc tải/cập nhật dữ liệu, DOM markup, styling/theming và các trình chỉnh sửa tùy chỉnh.

### Key Positioning Pillars

1. **API Ba Lớp Tiến Tiến từ Một Điểm Nhập Duy Nhất (`@zealakit/datagrid-react`)**
   - **Prebuilt Components (`<DataGrid>`)**: Markup và hành vi tích hợp sẵn thông qua `features` khai báo (chế độ managed) hoặc một `instance` bên ngoài (chế độ external).
   - **Base Components (`<Grid>`, `<GridHeader>`, `<GridBody>`, `<GridRow>`, `<GridCell>`, `<DataGridEditor>`, v.v.)**: Các primitive có thể kết hợp, không áp đặt style, hỗ trợ `ref`-forwarding, bảo vệ các thuộc tính ARIA và danh tính được quản lý trong khi nhường phần markup/styling cho người dùng.
   - **Hooks & Functions (`createDataGrid`, `useDataGrid*`, các hàm trợ giúp prop)**: Truy cập lập trình trực tiếp và dựa trên `useSyncExternalStore` vào trạng thái bảng lưới, lệnh, kích thước, clipboard, lịch sử, mô-đun hàng/cột, xuất dữ liệu và lưu trữ bố cục.
   - Cả ba lớp đều hoạt động trên **cùng một thực thể `DataGrid` duy nhất** và có thể kết hợp trên cùng một trang hoặc bảng lưới mà không nhân đôi trạng thái.

2. **Tích hợp `@zealakit/ui-engine` Tối giản, Tập trung**
   - `@zealakit/ui-engine` chỉ được sử dụng cho hạ tầng cấp trang dùng chung giữa các thành phần: thông báo live-region toàn trang cho trình đọc màn hình (`announce`) và điều phối ngăn xếp Escape/overlay (`createLayer`).
   - `@zealakit/ui-engine` **không** phải là hệ thống styling, theme provider hay bộ thành phần giao diện trực quan cho bảng lưới.

3. **Khả năng Sử dụng Hàng đầu cho Lập trình viên & AI Coding Agents**
   - **Đối với Lập trình viên:** Không bắt buộc import subpath, suy luận kiểu TypeScript xuyên suốt định nghĩa cột và writer, gói thông báo i18n tích hợp sẵn (`dataGridMessagesEn`, `dataGridMessagesVi`, `dataGridMessagesZhCN`), và chẩn đoán lúc chạy ở môi trường dev (ví dụ cảnh báo `columns-identity-churn`).
   - **Đối với AI Coding Agents:** Các bất biến trạng thái xác định, mã lỗi rõ ràng (`DG0001`–`DG0012`), các mẫu gọi bị cấm minh bạch và quy tắc ranh giới không mơ hồ được thực thi bởi các script tự động của repo (`check:domains`, `check:isolation`, `api:check`, `validate:package`, `validate:tree-shaking`).

---

## 3. Target Personas & Core Use Cases

### 3.1 Target Personas

| Nhóm người dùng | Lớp tiếp cận chính | Mục tiêu & Mối quan tâm chính | Cạm bẫy thường gặp & Rào chắn |
| --- | --- | --- | --- |
| **Lập trình viên React mới / cần tích hợp nhanh** | Prebuilt `<DataGrid>` (Chế độ Managed) | Xuất xưởng nhanh bảng có thể chỉnh sửa hoặc chỉ đọc với sắp xếp, lọc, phân trang hoặc clipboard mà không cần tự nối state store thủ công. | 1) Định nghĩa `columns` inline ở mỗi lần render sẽ kích hoạt cảnh báo `columns-identity-churn` sau 3 lần render—hãy memoize `columns` hoặc định nghĩa ngoài render.<br>2) Thay đổi `features` của năng lực/mô-đun (`history`, `sorting`, `filtering`, v.v.) hoặc `onCellsChange` sẽ tạo lại instance được quản lý.<br>3) Kỳ vọng CSS theme dựng sẵn—markup/styles vẫn do ứng dụng sở hữu.<br>4) Bật `cut`/`paste`/`history`/`fillHandle` mà không truyền `onCellsChange` sẽ âm thầm vô hiệu hóa ghi hàng loạt. |
| **Lập trình viên nâng cao / Tùy biến UI** | Base Components (`<Grid*>`) + Hooks (`createDataGrid`, `useDataGrid*`) | Xây dựng bố cục bảng tùy chỉnh, trình chỉnh sửa riêng (kể cả portal/popover), thanh công cụ bên ngoài, vùng cố định/sticky hoặc virtualizer tùy chỉnh dùng chung một store. | 1) Tạo `createDataGrid(...)` bên trong render—hãy tạo ngoài render hoặc trong initializer ổn định.<br>2) Dựa vào blur/unmount để tự động lưu chỉnh sửa—commit/cancel phải được gọi tường minh.<br>3) Gọi `useDataGridState` bên trong từng ô thay vì `useDataGridCell` theo từng ô sẽ gây rerender toàn bộ bảng. |
| **AI Coding Agent** | Cả 3 lớp (tuân thủ ranh giới `core → dom → react`) | Sinh mã tích hợp đúng, an toàn kiểu, chuẩn trợ năng mà không vi phạm bất biến Core/Adapter hay đưa vào anti-pattern. | Tuân thủ hợp đồng bất biến & mẫu bị cấm rõ ràng trong Mục 3.3. |

### 3.2 Primary Business Workflows

1. **Bảng CRUD Quản trị & Vận hành**
   - Cột định kiểu (`"text" | "number" | "select" | "date" | "boolean" | "custom"`), quyền chỉnh sửa từng ô (`isCellEditable`), xác thực trường đồng bộ/bất đồng bộ (`validate`), vòng đời commit/cancel tường minh, chọn hàng bằng checkbox (mô-đun `rows` với chế độ loại trừ O(1) khi chọn tất cả), và lập kế hoạch chèn/xóa/nhân bản/sắp xếp lại hàng qua `commitRowChanges`.
2. **Bảng tính & Nhập liệu Hàng loạt**
   - Chọn đơn ô và vùng chữ nhật `{ anchor, focus }` (`Shift+Arrow`, `Shift+Click`, kéo con trỏ với tùy chọn `useDataGridAutoScroll`, `Shift+Space` theo hàng, `Ctrl/Cmd+Space` theo cột, `Ctrl/Cmd+A` tất cả).
   - Sao chép/cắt/dán clipboard trình duyệt qua TSV và phân tích/tuần tự hóa HTML `<table>` không cần DOM, dán lặp lát (`fill: "tile"`), bảo vệ chống tiêm công thức (`formulaGuard`, mặc định `"prefix-quote"` trong Prebuilt), tay cầm kéo điền (`"copy" | "series"`), ghi theo nhóm (`transaction`, `fill`, `replace`), `Ctrl/Cmd+Enter` lưu vào toàn vùng chọn, undo/redo có kiểm tra xung đột (giới hạn mặc định `100`), và xử lý gõ tổ hợp IME/Telex an toàn (`isComposing` + `keyCode === 229`).
3. **Bảng dữ liệu Server-Side có Block Cache**
   - Bộ nhớ đệm khối `data-source` với cơ chế loại bỏ LRU (không bao giờ loại bỏ khối của hàng đang hoạt động hoặc đang chỉnh sửa), hủy bằng `AbortSignal` khi đổi sắp xếp/lọc, loại bỏ phản hồi cũ, hàng giữ chỗ không thể chỉnh sửa nhưng điều hướng được (`{ kind: "placeholder", index }`), các hook trạng thái tải/ghi chờ (`useDataGridLoading`, `useDataGridPendingWrites`), và lớp phủ ghi `"optimistic"` tùy chọn chỉ ghi vào lịch sử sau khi máy chủ xác nhận.
4. **Chế độ xem Phân cấp, Nhóm & Master-Detail**
   - Mô-đun `tree` (`getParentId`, `flattenSubRows`, chế độ lọc `keep-ancestors`/`leaf-only`, các thuộc tính ARIA `treegrid`).
   - Mô-đun `grouping` (nhóm đa cột, hàm tổng hợp tích hợp `sum`/`avg`/`min`/`max`/`count`/`countDistinct` hoặc hàm tổng hợp tùy chỉnh, chân nhóm tùy chọn, các `GroupRowId` tổng hợp).
   - Bảng mở rộng `rowDetail` và `pinnedRows` ghim trên/dưới.

### 3.3 AI Coding Agent Golden Rules & Forbidden Patterns

- **Không bao giờ** import trực tiếp `@zealakit/datagrid` hoặc `@zealakit/datagrid-dom` trong mã ứng dụng/người dùng; chỉ import từ `@zealakit/datagrid-react`.
- **Không bao giờ** thay đổi trực tiếp các hàng nguồn bên trong bản nháp trình chỉnh sửa; bản nháp chỉ tồn tại trong phiên chỉnh sửa Core cho đến khi `commitEdit` / `commitCellChanges` thành công.
- **Không bao giờ** truyền đồng thời `instance` và các prop chế độ managed (`rows`, `columns`, `getRowId`, `onCellChange`, `onCellsChange`, `defaultActiveCell`, `editable`, `clipboard`, `history`) vào `<DataGrid>` (sẽ ném lỗi đồng bộ trong `packages/react/src/components/prebuilt/data-grid.tsx`).
- **Không bao giờ** kết hợp đồng thời mô-đun `grouping` và `tree` trên cùng một bảng lưới (cả hai đều đăng ký giai đoạn view `group` và ném lỗi `DG0011`).
- **Không bao giờ** gọi `updateView({ columns })` khi đang dùng `dataSource` máy chủ (làm mất các accessor máy chủ đã bọc).
- **Không bao giờ** phát lệnh chọn/vùng/chỉnh sửa/view/năng lực bên trong một lượt thông báo store đồng bộ (`DG0004`, ngoại trừ các lệnh chọn tái nhập được hoãn).
- **Không bao giờ** thay đổi vùng chọn hoặc ô đang chọn trong khi phiên chỉnh sửa đang hoạt động (`DG0005`).

---

## 4. Functional Requirements

| Lĩnh vực | Tóm tắt yêu cầu | Triển khai / API thực tế |
| --- | --- | --- |
| **Danh tính Logic** | Mọi ô được định địa chỉ bằng `{ rowId, columnId }` suy ra từ `getRowId` và ID cột, không bao giờ dùng chỉ số mảng. ID hàng/cột trùng lặp phải thất bại nguyên tử (`DG0001`, `DG0002`). | `packages/core/src/foundation/`, `packages/core/src/store/kernel.ts` |
| **Chọn ô & Vùng chọn** | Một ô hoạt động, một ô được chọn và một vùng chọn `{ anchor, focus }` duy nhất; được kiểm soát theo năng lực (`selectable`, `rangeSelectable`); `Shift+Arrow`, `Shift+Click`, kéo con trỏ, `Home`/`End`, `PageUp`/`PageDown`, `Ctrl/Cmd+Arrows`. | `packages/core/src/selection/`, `useDataGridSelection`, `useDataGridRange`, `useDataGridRangeSelection` |
| **Vòng đời Chỉnh sửa** | Bản nháp cô lập dữ liệu chưa lưu (so sánh `Object.is`); xác thực chạy trước khi lưu; không tự lưu khi blur/unmount/scroll; kết quả xác thực/lưu bất đồng bộ được bảo vệ bởi session ID, draft revision và `AbortSignal`. Unmount/remount khi ảo hóa vẫn giữ nguyên phiên và khôi phục tiêu điểm trình chỉnh sửa. | `packages/core/src/editing/`, `DataGridEditor`, `useDataGridEditing`, `useDataGridEditorFocusTarget` |
| **Năng lực & Quyền hạn** | Kiểm soát ở cấp bảng (`editable`, `selectable`, `rangeSelectable`, `clipboard.{copy,cut,paste}`) và từng ô (`isCellEditable`). Cập nhật lúc chạy qua `setCapabilities` / `setCellEditabilityResolver`; tắt `editable` sẽ hủy phiên chỉnh sửa đang mở; mục chỉ đọc phát ra `aria-readonly`. | `packages/core/src/grid/runtime-config.ts`, `packages/core/src/view/` |
| **Pipeline Mô hình Hàng & Cột** | Thứ tự giai đoạn chuẩn: `filter → sort → group → paginate` (+ giai đoạn `pin` cuối cùng trong `rows`). Hàng đang sửa được ghim tại chỗ đến khi kết thúc sửa (`deferReorderWhileEditing`, mặc định `true`). Mô-đun cột quản lý hiển thị, thứ tự, ghim trái/phải, nhóm tiêu đề đa cấp và độ rộng `flex` (`setContainerWidth`). | `packages/core/src/modules/`, `packages/core/src/row-model/`, `packages/core/src/columns/`, `packages/core/src/rows/` |
| **Clipboard, Fill & Lịch sử** | Clipboard TSV + HTML `<table>`, dán lặp lát, `clipboardCodec` theo cột, `formulaGuard` (`"off" \| "prefix-quote" \| "strip"`), tay cầm kéo điền (`"copy" \| "series"`), ghi theo nhóm (`transaction`/`fill`/`replace`), và undo/redo trong bộ nhớ có kiểm tra xung đột (giới hạn mặc định `100`). | `packages/core/src/clipboard/`, `packages/core/src/fill/`, `packages/core/src/history/` |
| **Ảo hóa (Virtualization)** | Chỉ mục kích thước cây Fenwick trên Core sizing (`useDataGridVirtualizer`) + `useDataGridAutoScroll`. Prebuilt tự động bật ảo hóa hàng khi `rows.length > 1000` (`AUTO_VIRTUALIZATION_ROW_THRESHOLD = 1000`), với chiều cao khung nhìn mặc định `480px` và `5` hàng đệm (overscan). | `packages/react/src/virtualization/`, `packages/react/src/components/prebuilt/features.ts` |
| **Tuần tự hóa & Tương tác** | Xuất CSV chuẩn RFC 4180, xuất CSV theo khối (async-generator/chunked trên các block máy chủ), nhập CSV qua `pasteText`, ma trận xuất (`getDataGridExportMatrix`), mô hình/HTML in (`printDataGrid`), lưu trữ bố cục đã làm sạch (`sanitizeLayoutState` + `useDataGridLayoutState`), và tương thích TanStack Table (`fromTanStackTable`). | `packages/core/src/serialization/`, `packages/react/src/data-export/`, `packages/react/src/layout/`, `packages/react/src/tanstack/` |
| **Trợ năng & Đa ngôn ngữ** | Tiêu điểm DOM thực + roving `tabIndex` (không dùng `aria-activedescendant`), dự phòng `tabIndex=-1` trên container, đảo chiều phím mũi tên ngang RTL (`direction: "auto"`), `tabBehavior` (`"navigate"` mặc định so với `"exit"`), thông báo live-region & ngăn xếp layer từ `@zealakit/ui-engine`, cùng các gói thông báo Prebuilt EN/VI/zh-CN. | `packages/react/src/a11y/`, `packages/react/src/announcements/`, `packages/react/src/components/prebuilt/messages/` |

---

## 5. Non-Functional Requirements

1. **Hiệu năng Render & Thuật toán**
   - Đăng ký theo từng ô qua `useSyncExternalStore` + `subscribeCell`: sửa dữ liệu đơn ô, dán, cắt và hoàn tác chỉ rerender các ô bị ảnh hưởng; cập nhật chỉ thay đổi bản nháp không rerender các ô không chỉnh sửa.
   - So sánh vùng chọn bằng cờ bit (`inRange`, `isAnchor`, `edges`) chạy trong `O(min(observed, changed region))`.
   - `updateView({ rows })` và `patchRows` đi theo nhánh nhanh `O(replaced rows)` khi độ dài, ID và thứ tự khớp nhau.
   - Sao chép/cắt/dán clipboard kiểm tra giới hạn `maxCells` (mặc định `100,000`) ngay từ đầu; xác thực từng ô khi dán dùng độ đồng thời có giới hạn (`pasteValidationConcurrency`, mặc định `16`).
2. **Kích thước Gói & Tree-Shaking**
   - Tổng kích thước nén gzip của mọi tệp `.js` trong `packages/{core,dom,react}/dist` phải nằm trong ngưỡng **`170,890` bytes gzip ± 2%** (tối đa **`174,307` bytes** theo `scripts/size-budget.json` và `scripts/check-size.ts`).
   - Gói phải duy trì `"sideEffects": false` và vượt qua kiểm chứng tree-shaking bản dựng production Vite trên các bundle Hooks-only, Base-only, Prebuilt-only và Mixed-API (`scripts/validate-tree-shaking.ts`).
3. **Bảo mật & Ranh giới DOM An toàn**
   - Văn bản bảng tính được sao chép/cắt hỗ trợ `formulaGuard` (Prebuilt mặc định `"prefix-quote"`) để vô hiệu hóa các ký tự dẫn đầu `=`, `+`, `-`, `@`, `\t`, `\r` trên giá trị chuỗi trong khi vẫn giữ nguyên kiểu số.
   - Không có bất kỳ lỗ hổng tiêm HTML nào trong `packages/` và `examples/`: `scripts/check-html-sinks.ts` chặn `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html`, `setAttribute("style")` và `style.cssText`.
   - Thông báo `GridError` / `GridRangeError` không bao giờ nhúng ID hàng hoặc ID cột (`details` mang các ID có cấu trúc).
   - `sanitizeLayoutState` không bao giờ ném lỗi trên JSON không tin cậy, loại bỏ các khóa prototype-pollution (`__proto__`) và giới hạn kích thước payload bố cục.
4. **Kiến trúc, Cô lập & Tính di động**
   - DAG miền nghiêm ngặt được thực thi bởi `scripts/check-domains.ts`.
   - Cô lập chéo thành phần (Rule X36) được thực thi bởi `scripts/check-isolation.mjs` (không tham chiếu tới các thành phần `@zealakit/*` cùng cấp ngoài `@zealakit/ui-engine`).
   - Chặn rò rỉ đường dẫn workspace nội bộ bằng `scripts/check-internal-leak.ts`.
   - Tên tệp nguồn dạng kebab-case được thực thi bởi `scripts/check-file-names.ts`.
   - Các peer dependency bên ngoài (`react`, `react-dom`, `@zealakit/ui-engine`) không bao giờ được đóng gói vào `dist/`.

---

## 6. Release Scope (`v1.0.0-beta.1`) vs. Deferred Scope

| Trong phạm vi (`v1.0.0-beta.1`) | Tạm hoãn / Ngoài phạm vi |
| --- | --- |
| API công khai ba lớp `@zealakit/datagrid-react` + `core` & `dom` được vendor | Phát hành `@zealakit/datagrid-vue` / `@zealakit/datagrid-svelte` (theo `AGENTS.md` / `.changeset/README.md`; xem Mục 8) |
| Clipboard TSV + tập con HTML `<table>` không dùng DOM (`parseClipboardHtml` / `serializeClipboardHtml`) | Định dạng clipboard nhị phân/XML riêng của Rich/Excel; bộ xuất tệp XLSX tích hợp sẵn (ứng dụng dùng `getDataGridExportMatrix`) |
| Vùng chọn hình chữ nhật đơn `{ anchor, focus }` | Chọn đa vùng / vùng rời rạc |
| Lịch sử thao tác trong bộ nhớ (giới hạn `100`), có kiểm tra xung đột | Lịch sử cộng tác, lưu trữ bền vững hoặc tua ngược thời gian |
| Slot `DataGridEditor` theo từng ô + tích hợp `createLayer` | Quyết định vị trí lớp trình chỉnh sửa nổi cuối cùng (ADR 0006 vẫn ở trạng thái Open) |
| Mô hình quyền chỉnh sửa & năng lực (`editable`, `selectable`, `rangeSelectable`, `isCellEditable`, `aria-readonly`) | Mô hình năng lực ARIA cho trạng thái disabled tách biệt |
| Hàm trợ giúp tương thích `fromTanStackTable` | Adapter TanStack Table chuyên biệt đầy đủ (ADR 0007 Deferred) |
| Các mô-đun `sorting`, `filtering`, `search`, `grouping`, `tree`, `pagination`, `columns`, `rows`, `fill`, `data-source` | `crossPageNavigation: "turn-page"`, sắp xếp nhóm theo giá trị tổng hợp, chân nhóm ghim cố định, nhảy tới ô không rỗng dựa theo dữ liệu |

---

## 7. Acceptance Criteria & Phase 13 Release Readiness

### 7.1 Automated Release Gates

Mọi kiểm tra trong [`package.json`](../../../package.json) ở thư mục gốc phải đạt trước khi phát hành:
1. **`pnpm check`**: Chạy `pnpm build`, `pnpm typecheck`, `pnpm test` (bộ test đơn vị/jsdom Vitest), `pnpm check:isolation`, `pnpm test:scripts`, `pnpm lint` (`oxlint`), `pnpm format:check` (`oxfmt`), `pnpm check:domains`, `pnpm validate:package`, `pnpm api:check` (`@microsoft/api-extractor` đối chiếu `packages/react/etc/public-api.d.ts`), `pnpm size:check`, `pnpm readme:check`, `pnpm check:local-engine`, `pnpm check:html-sinks`, `pnpm check:engine-usage`, `pnpm check:internal-leak` và `pnpm check:file-names`.
2. **Các cổng RC bổ sung**: `pnpm validate:tree-shaking` (kiểm chứng Vite DCE), `pnpm test:browser` (Vitest browser + Playwright), `pnpm compat` (ma trận tương thích React/TypeScript), `pnpm bench` (benchmark core + React) và `pnpm release:check` (kiểm tra tarball & manifest trong `scripts/publish.ts`).

### 7.2 Known Phase 13 Gaps & Trade-offs

- **Ma trận trình đọc màn hình & IME thủ công chưa chạy:** [`docs/specs/a11y-matrix/a11y-matrix.vi-VN.md`](../a11y-matrix/a11y-matrix.vi-VN.md) liệt kê các kịch bản NVDA, JAWS, VoiceOver (macOS/iOS), TalkBack và IME CJK + Telex tiếng Việt trên Safari/Firefox với trạng thái `not run`.
- **Ma trận Hydration chưa hoàn tất:** [`README.md`](../../../README.md) gốc ghi nhận các ma trận kiểm thử trình đọc màn hình thủ công và SSR hydration chưa hoàn tất cho bản `v1.0.0-beta.1`.
- **Kiểm thử trình duyệt giới hạn Chrome:** `packages/react/tests/browser/grid.browser.test.tsx:91` sử dụng `it.skipIf(!navigator.userAgent.includes("Chrome"))`.
- **Đánh đổi bàn phím & con trỏ:** `Tab`/`Shift+Tab` mặc định giới hạn bên trong bảng lưới (`tabBehavior: "exit"` là tùy chọn bật thêm); tự động cuộn khi kéo con trỏ là tùy chọn qua `useDataGridAutoScroll`.

---

## 8. Discrepancies & Follow-ups

Các điểm không khớp sau đây đã được ghi nhận trong đợt kiểm tra ban đầu và **đã được khắc phục** (chính sách đa adapter `1.0.0-beta.1`):

1. **`scripts/check-local-engine.ts` so với `packages/react/package.json` & `scripts/validate-package.ts`**: `scripts/check-local-engine.ts:22-26` báo lỗi nếu bất kỳ gói nào liệt kê `@zealakit/ui-engine` trong `peerDependencies`, mâu thuẫn trực tiếp với `packages/react/package.json:54`, `.changeset/ui-engine-peer.md` và `scripts/validate-package.ts:206-210` (vốn yêu cầu `@zealakit/ui-engine` trong `peerDependencies`). Ngoài ra, `packages/vue`, `packages/svelte` và `packages/vanilla` import `@zealakit/ui-engine` trong `src/` nhưng chỉ khai báo ở `devDependencies`, không phải `peerDependencies`.
2. **`scripts/check-engine-usage.ts` yêu cầu `@zealakit/ui-engine` trong `packages/dom/src`**: `scripts/check-engine-usage.ts:5` đưa `"dom"` vào `REQUIRED_PACKAGES`, nhưng `packages/dom/src` không chứa bất kỳ import `@zealakit/ui-engine` nào.
3. **Trạng thái phát hành của các adapter Vue / Svelte / Vanilla**: `AGENTS.md` (dòng 24, 31, 61) và `.changeset/README.md` nêu chỉ `@zealakit/datagrid-react` được phát hành còn Vue/Svelte là riêng tư/chưa phát hành, trong khi `packages/{vue,svelte,vanilla}/package.json` đặt `"private": false`, `"version": "1.0.0-beta.1"` và `"publishConfig": { "access": "public" }`; `scripts/validate-package.ts:159-160` khẳng định Vue và Svelte phải phát hành được; `scripts/publish.ts:8-13` đóng gói/phát hành cả bốn adapter; và `artifacts/` chứa các tarball `1.0.0-beta.1.tgz` cho cả bốn gói.
4. **Mục "Scope and limitations" trong `README.md` gốc chậm hơn tính năng đã triển khai**: `README.md:115-118` nêu chưa có sắp xếp, lọc, phân trang, virtualizer, HTML clipboard hay fill handle tích hợp sẵn, trong khi tất cả các tính năng này đều đã được triển khai và export trong `packages/react/src/index.ts`.
5. **Mã lỗi `DG0012` thiếu trong `packages/core/README.md`**: `packages/core/src/foundation/errors.ts:17` định nghĩa `DG0012` (thứ tự patch hàng không hợp lệ, được ném trong `packages/core/src/view/row-patch.ts:56,63`), nhưng `packages/core/README.md:375-387` dừng ở `DG0011`.
6. **Bảng mô-đun trong `packages/core/README.md` chưa đầy đủ**: `packages/core/README.md:32-45` mô tả 12 thư mục miền và bỏ sót 6 thư mục đang hoạt động (`row-model`, `columns`, `rows`, `fill`, `data-source`, `serialization`) có mặt trong `packages/core/src/`, `packages/core/package.json` và `scripts/check-domains.ts`.
7. **Cách diễn đạt mô hình năng lực trong `AGENTS.md` & `packages/core/README.md`**: `AGENTS.md:31-32,211` và `packages/core/README.md:425-426` nêu không có mô hình năng lực disabled/read-only, trong khi `capabilities`, `isCellEditable`, `setCapabilities` và `aria-readonly` đã được triển khai và tài liệu hóa trong `packages/core/README.md:77-119` và `packages/react/CHANGELOG.md:38-45` (chỉ thiếu một mô hình trạng thái/ARIA `disabled` riêng biệt).
8. **Prop alias `grid` đã lỗi thời trên Prebuilt `DataGrid`**: `AGENTS.md:161-163` đề cập tới alias `grid` đã lỗi thời trên `DataGrid`, nhưng `packages/react/src/components/prebuilt/data-grid.tsx` và `props-types.ts` chỉ chấp nhận `instance`.
