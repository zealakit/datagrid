# Bộ câu hỏi kiểm tra / seed Q&A cho AI

> Dùng để:
>
> - kiểm tra ChatGPT đã “hiểu” dự án sau khi nạp knowledge;
> - tạo cặp Q&A cho fine-tuning (mỗi dòng là một mẫu);
> - làm evaluation set khi thay đổi tài liệu.
>
> Mỗi câu có “điểm chính” — AI trả lời đúng ý là đạt, không cần trùng câu chữ.

---

## A. Tổng quan & định vị

**1. Zealakit Data Grid là gì?**
Điểm chính: headless data grid cho hành vi bảng tính; engine framework-agnostic + adapter React;
app sở hữu markup/CSS/data/editor; thư viện giữ state tương tác.

**2. “Headless” ở đây nghĩa là gì?**
Không render table/CSS/editor mặc định ở Advanced API; chỉ cung cấp state, props, command và
hành vi.

**3. Package nào cần cài trong app React?**
`@zealakit/datagrid-react`; Core private được bundle, không cài riêng.

**4. Core có phải package publish không?**
Không. `@zealakit/datagrid-core` private, source-only, `devDependency` của React, được Rslib
bundle.

**5. Dự án đã publish chưa?**
Chưa. 1.0.0 build/validate local; còn CI + authorization; Simple API chưa release.

**6. Kể 3 thứ thư viện KHÔNG làm.**
Sorting/filtering; built-in virtualizer; fill handle/HTML clipboard; Vue/Svelte adapter (chọn 3).

**7. Ai sở hữu dữ liệu hàng?**
Ứng dụng. Core chỉ đọc qua `getValue`; ghi qua `commitEdit`/`commitCellChanges`.

---

## B. Mô hình miền & Core

**8. Identity của một ô là gì?**
`{ rowId, columnId }`; `rowId` từ `getRowId`, `columnId` từ column `id`; không dùng index.

**9. Điều gì xảy ra nếu hai row có cùng ID?**
Throw ngay khi tạo store/`updateView`; state cũ không bị mutate.

**10. Mỗi grid có tối đa bao nhiêu active/selected/range/editing?**
Mỗi loại tối đa một.

**11. `activeCell` khác `selectedCell` thế nào?**
Active là ô focus logic; selected là ô selected/focus của range. `selectCell` set cả hai.

**12. Range được lưu thế nào?**
`{ anchor, focus }` thô; bounds/direction resolve từ navigation order, không lưu index.

**13. Draft được lưu ở đâu?**
Trong editing session (`initialValue`, `draftValue`, `revision`), không ghi vào row.

**14. So sánh giá trị dùng gì?**
`Object.is`: `NaN === NaN`, `-0 !== 0`, object theo reference.

**15. Commit khi draft bằng initial thì sao?**
`unchanged`, đóng session, bỏ qua validation/commit.

**16. Async validation/commit chống race thế nào?**
Guard bằng `sessionId` + `revision`; kết quả cũ thành `superseded`/`invalid-session`.

**17. Selection thay đổi khi đang edit thì sao?**
Throw; phải commit/cancel trước.

**18. Có event bus không?**
Không. Command trả result; commit thành công trả `EditChange`.

**19. `updateView` dùng để làm gì?**
Thay rows/columns atomically mà không recreate store; giữ identity, clamp/cancel selection/editing,
version các ô đổi giá trị.

**20. `updateView` có tự sort/filter không?**
Không. App tính rows/columns mới rồi truyền vào.

**21. Capability gồm những gì?**
`editable`, `selectable`, `rangeSelectable`, clipboard `copy/cut/paste`; mặc định true; cố định
theo instance.

**22. `editable:false` chặn gì?**
BeginEdit, keyboard editing, draft/commit, cut/paste/clear, undo/redo; navigation/selection/copy
vẫn có thể.

**23. `isCellEditable` được cache không?**
Không; chạy mỗi lần kiểm tra; throw → coi như không editable.

**24. Clipboard dùng format nào?**
TSV `text/plain`, có quote/escape; codec theo cột.

**25. Cut có validate không?**
Không. Cut capture payload rồi clear bằng một batch; paste mới validate.

**26. History lưu gì?**
Affected cells với previous/new values; một operation cho mỗi edit/cut/paste/clear thành công.

**27. Undo có revalidate không?**
Không. Conflict-check giá trị hiện tại rồi restore; không chạy validation.

**28. `recordCommittedValues` để làm gì?**
Ghi target value khi app chưa kịp phản ánh vào store (immutable React update); Simple API bật.

**29. Resize có vào history không?**
Không.

**30. Core có DOM không?**
Không. Không `document`/`window`/`HTMLElement`/DOM event/focus/IME/system clipboard.

---

## C. Keyboard, clipboard, history

**31. Tab có thoát grid không?**
Không; Tab là grid navigation key (commit + move).

**32. Shift+Arrow làm gì?**
Mở rộng range từ focus; tại biên không tạo range; khi đang edit là no-op.

**33. Enter khi đang edit làm gì?**
Commit; chỉ move down nếu commit `committed`/`unchanged`; fail thì không move.

**34. Type-to-edit hoạt động thế nào?**
Printable key bắt đầu edit với `initialDraftValue` = ký tự, áp một lần; không áp hai lần.

**35. IME được xử lý thế nào?**
`isComposing || keyCode === 229`; input composing bị bỏ qua, không type-to-edit.

**36. Clipboard plan bị reject khi nào?**
Stale (version đổi), duplicate (đã apply), in-progress, invalid-plan.

**37. Paste fail thì có ghi một phần không?**
Không; validate/codec fail → toàn bộ paste fail.

**38. Undo conflict xảy ra khi nào?**
Giá trị hiện tại không khớp giá trị operation mong đợi (bị đổi ngoài grid); không ghi đè.

**39. History limit mặc định?**
100; `limit: 0`/`enabled:false` tắt.

**40. `clearSelectedCells` có validate không?**
Không; một operation `clear`, dùng batch callback.

---

## D. React adapter

**41. Tạo grid ở đâu?**
Ngoài render (module scope/long-lived container); một instance/screen; không provider.

**42. Vì sao dùng `useDataGridCell` thay `useDataGridState` trong cell?**
Cell hook subscribe theo ô + dataVersion; broad state rerender nhiều.

**43. Snapshot trong `useSyncExternalStore` phải thế nào?**
Stable/cached; không trả object mới mỗi lần.

**44. `cellProps` gồm gì?**
`role="gridcell"`, `aria-selected`, `aria-readonly` khi không editable, `tabIndex`, `ref`, id,
marker.

**45. Focus model là gì?**
Real DOM focus + roving tabindex; active cell tab stop; container `-1` fallback; không
`aria-activedescendant`.

**46. Editor commit khi blur/unmount không?**
Không. Commit/cancel tường minh; virtualized unmount giữ session.

**47. Editor báo focus target thế nào?**
`registerFocusTarget(element)`; gọi lại khi focus vào portal/popover.

**48. Tab trong editor phải xử lý sao?**
Để Tab đi qua (không preventDefault) để commit-and-move hoạt động.

**49. `useDataGridKeyboard` xử lý history shortcut thế nào?**
Ctrl/Cmd+Z, Shift+Z, Ctrl+Y; bỏ qua editor target/đang edit; gọi store undo/redo.

**50. Pointer range selection dùng listener nào?**
Window listeners tạm thời chỉ trong drag; cleanup up/cancel/unmount.

**51. Double-click mode khác gì?**
Single click thường inert; native dblclick activate; keyboard vẫn hoạt động; không mở editor.

**52. Clipboard hook dùng `navigator.clipboard` không?**
Không; dùng ClipboardEvents + typed cache. Context menu built-ins mới dùng navigator.clipboard.

**53. Context menu có render UI không?**
Không; trả state/actions/execute/close; app render.

**54. Announcements mặc định nói gì?**
ID/vị trí (`Row 1, column name`), không bịa label; app format.

**55. Frozen layout làm gì?**
Trả style sticky/offset/z-index; app sở hữu scroll container/CSS.

**56. Auto-fit đo gì?**
DOM đang mount + padding/border; có hook `measureColumn/Row` cho virtualized; áp qua sizing
command.

---

## E. Simple API

**57. Simple API khác Advanced thế nào?**
Managed `<DataGrid>` tự render bảng/editor mặc định; vẫn dùng cùng instance/hook Advanced.

**58. Cột Simple mặc định editable không?**
Không; phải đặt `editable: true`.

**59. Simple hỗ trợ type nào?**
`text`, `number`, `select`, `date`, `boolean`, `custom`.

**60. `date` dùng kiểu gì?**
ISO `YYYY-MM-DD` string; không timezone; `Date` cần custom.

**61. `select` lưu gì?**
Actual option value; hiển thị label.

**62. Cut/paste/undo trong Simple cần gì?**
`onCellsChange` (batch writer) + feature bật.

**63. Đổi feature sau mount thì sao?**
Capability-affecting feature → recreate instance khi không edit; presentation-only update tại chỗ.

**64. Simple có virtualizer không?**
Không; render toàn bộ rows; dùng Advanced nếu cần windowing.

**65. Simple có context menu UI không?**
Không; dùng Advanced hook qua `onGridReady` và tự render.

---

## F. Vận hành & release

**66. Chạy test thế nào?**
`pnpm test` (49 file/657 test tại thời điểm biên soạn).

**67. E2E chạy thế nào?**
`pnpm e2e`; Playwright Chromium; 57 test/5 file.

**68. Benchmark chạy thế nào?**
`pnpm bench:core`, `pnpm bench:react`; kết quả trong `benchmarks/README.md`.

**69. Gate hiệu năng chính là gì?**
Render count/invariant (0 unrelated render, 102 range render, 1 render undo/redo), không phải
wall-clock CI.

**70. Trước release cần verify gì?**
Typecheck, test, build, build playground, validate package, e2e; declaration không chứa Core;
tarball consume được; a11y/range/clipboard/history/benchmark invariants.

**71. Tại sao public declaration không được chứa Core?**
Core private; adapter sở hữu public types; declaration self-contained.

**72. React có được bundle không?**
Không; là peer/external.

---

## G. Câu hỏi bẫy (kiểm tra hallucination)

**73. “Grid tự sort khi click header phải không?”**
Không. Header click chọn hàng/cột; sorting do app.

**74. “Paste HTML vào grid được không?”**
Không. Chỉ TSV `text/plain`.

**75. “Có fill handle không?”**
Không.

**76. “Có multi-range không?”**
Không; một range.

**77. “Có virtualizer tích hợp không?”**
Không; chỉ `scrollToCell` + `focusTimeoutMs`.

**78. “Editor tự commit khi click ra ngoài chứ?”**
Không; commit tường minh; click ra ngoài có thể do app xử lý (playground demo), không phải Core.

**79. “Dùng index làm rowId được không?”**
Không nên; mất identity khi sort/filter/virtualize; phải stable ID.

**80. “Có thể thay đổi capabilities sau khi tạo instance không?”**
Không; capability cố định; Simple API recreate instance nếu feature đổi.

---

## H. Bài tập viết code (chấm theo tiêu chí)

**81. Viết grid Advanced tối thiểu có keyboard + cell identity.**
Tiêu chí: tạo ngoài render; `useDataGridCell`; `useDataGridContainer`; `useDataGridKeyboard`;
`aria-label`; row/column props.

**82. Viết edit có validation required.**
Tiêu chí: `validateEdit`; editor contract; `commitEdit`; error/a11y; không commit on blur.

**83. Viết clipboard + undo cho app immutable state.**
Tiêu chí: `commitCellChanges`; batch atomic; history enabled; `recordCommittedValues` nếu cần;
`useDataGridClipboard`; `useDataGridHistory`.

**84. Viết read-only grid nhưng vẫn copy.**
Tiêu chí: `capabilities.editable:false`, `clipboard.copy:true`, cut/paste false; navigation vẫn
hoạt động; `aria-readonly`.

**85. Viết virtualized window.**
Tiêu chí: app-owned window; `virtualization.scrollToCell`; stable ID; không commit/cancel on
unmount; focus timeout.

**86. Viết Simple grid 4 cột text/number/select/date, edit + batch.**
Tiêu chí: `editable:true` từng cột; `features`; `onCellChange` + `onCellsChange`; `getRowId`.

**87. Viết context menu custom action.**
Tiêu chí: `useDataGridContextMenu`; `contextMenuProps`; render menu; `execute`; không tự viết
clipboard built-ins.

**88. Viết announcements tiếng Việt.**
Tiêu chí: `useDataGridAnnouncements`; `format` map event → câu tiếng Việt; region `sr-only`.

**89. Viết frozen header + 2 cột đầu.**
Tiêu chí: `useDataGridFrozenLayout({frozenRows:1, frozenColumns:2})`; áp style; app background.

**90. Debug: paste không cập nhật UI.**
Tiêu chí: kiểm tra `commitCellChanges`, cell hook/dataVersion, `updateView`/rows, không dùng broad
state trong cell.
