# Bộ ngữ cảnh AI cho Zealakit Data Grid

Thư mục này chứa tài liệu được biên soạn để **huấn luyện/ngữ cảnh hoá ChatGPT** (hoặc một trợ lý
AI khác) hiểu tổng thể và chi tiết dự án Zealakit Data Grid.

> **Cập nhật thuật ngữ:** public React API hiện có ba lớp — **Hooks & Functions**,
> **Base Components**, và **Prebuilt Components** (`<DataGrid>`). Tài liệu cũ có thể dùng
> “Simple API” (nay là Prebuilt Components) và “Advanced API” (nay là Hooks & Functions +
> Base Components). Khi xung đột, ưu tiên `packages/react/README.md` và source hiện tại.

## Nội dung

| File                                                                                                                      | Dùng để                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`01-tong-quan.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/01-tong-quan.md)                       | Bức tranh tổng thể: dự án là gì, giải quyết gì, kiến trúc, mô hình miền, bản đồ repo, thuật ngữ                                                                   |
| [`02-kien-truc-core.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/02-kien-truc-core.md)             | Engine `packages/core`: state, selection/range, editing, keyboard, clipboard, history, sizing, capabilities, `updateView`, notification                           |
| [`03-react-adapter.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/03-react-adapter.md)               | Adapter React: ba lớp API, lifecycle, hooks, Base Components, editor/focus, keyboard bridge, pointer, clipboard, context menu, Prebuilt `DataGrid`, API reference |
| [`04-van-hanh-va-release.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/04-van-hanh-va-release.md)   | Test, benchmark, CI, trạng thái release, giới hạn, roadmap, FAQ, nguồn sự thật                                                                                    |
| [`05-bo-cau-hoi-kiem-tra.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/05-bo-cau-hoi-kiem-tra.md)   | 90 câu hỏi kiểm tra/seed Q&A, gồm câu hỏi bẫy và bài tập viết code                                                                                                |
| [`chatgpt-context-pack.vi.md`](https://github.com/zealakit/datagrid/blob/main/docs/ai-context/chatgpt-context-pack.vi.md) | Bản rút gọn để dán vào system prompt/custom instructions                                                                                                          |

## Cách dùng với ChatGPT

### Cách 1 — Custom GPT / Projects (khuyến nghị)

1. Tạo Custom GPT hoặc Project.
2. Upload **tất cả** file `.md` trong thư mục này vào Knowledge.
3. Dán nội dung `chatgpt-context-pack.vi.md` vào **Instructions**.
4. Bật “Code Interpreter” nếu muốn ChatGPT đọc lại file nguồn trong repo.

### Cách 2 — Chat thường

1. Dán `chatgpt-context-pack.vi.md` vào đầu cuộc trò chuyện (hoặc Custom Instructions).
2. Khi cần đi sâu, dán thêm file `02`, `03`, `04` tương ứng.
3. Với câu hỏi API cụ thể, yêu cầu ChatGPT trích dẫn file nguồn (ví dụ
   `packages/react/src/types.ts`).

### Cách 3 — RAG / vector store

- Chunk theo heading cấp 2 (`##`) của từng file.
- Giữ metadata `file`, `section`, `version`.
- Ưu tiên retrieval từ `03-react-adapter.md` cho câu hỏi API, `02-kien-truc-core.md` cho hành vi
  engine, `04` cho trạng thái release/benchmark.

## Nguyên tắc trả lời đã cài trong context pack

- Phân biệt Core / React adapter / Advanced API / Simple API.
- Không bịa API hoặc tính năng không tồn tại.
- Sorting/filtering/virtualizer/fill handle/HTML clipboard/Vue/Svelte… là **không có** (trừ khi
  nói rõ app tự làm).
- Editing là tường minh; không commit on blur/unmount.
- Identity là `{ rowId, columnId }`, không dùng index.
- Package **chưa publish**; Simple API chưa release; hydration chưa verify.

## Mốc dữ liệu

- Package: `@zealakit/datagrid-react@1.0.0`.
- Commit tham chiếu: `bca397c` + thay đổi chưa commit của Simple API.
- Test: 49 file / 657 test pass (`pnpm test`, tại thời điểm biên soạn).
- Tài liệu được viết tiếng Việt, giữ thuật ngữ kỹ thuật tiếng Anh.

## Bảo trì

Khi code thay đổi:

1. Cập nhật file tương ứng (`01` → `04`).
2. Cập nhật `chatgpt-context-pack.vi.md` nếu thay đổi ảnh hưởng đến “hard facts” hoặc API chính.
3. Cập nhật mục “Mốc dữ liệu” ở trên.
4. Chạy lại `pnpm test` và ghi số liệu mới.

> Lưu ý: đây là tài liệu **dẫn xuất** (derived documentation). Khi mâu thuẫn với code,
> code là nguồn sự thật cuối cùng.
