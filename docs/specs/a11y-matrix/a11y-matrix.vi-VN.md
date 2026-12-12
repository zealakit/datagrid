# Accessibility test matrix (manual, per release)

Kiểm thử tự động nằm trong `packages/react/tests/a11y-i18n.test.tsx` (chạy `axe-core` trên các thành phần Base và mọi tổ hợp tính năng Prebuilt trong `jsdom`). Công cụ tự động không thể đánh giá đầu ra của trình đọc màn hình, vì vậy hãy chạy danh sách kiểm tra này trước mỗi bản phát hành và ghi lại kết quả bên dưới.

## Environments

| Trình đọc màn hình | Trình duyệt     | Nền tảng |
| ------------------ | --------------- | -------- |
| NVDA               | Firefox, Chrome | Windows  |
| JAWS               | Chrome          | Windows  |
| VoiceOver          | Safari          | macOS    |
| VoiceOver          | Safari          | iOS      |
| TalkBack           | Chrome          | Android  |

## Scenarios (each per environment, Prebuilt and a Base grid)

1. **Vào bảng lưới** bằng phím `Tab`: tiêu điểm rơi vào ô đang hoạt động (hoặc ô đầu tiên) và vị trí hàng/cột cùng tiêu đề của ô được đọc lên.
2. **Điều hướng** bằng các phím mũi tên, `Home`/`End`, `Page Up`/`Page Down`: mỗi lần di chuyển đều đọc ô mới và các tiêu đề của ô đó.
3. **Đọc tiêu đề**: tiêu đề cột và tiêu đề hàng được đọc cùng với ô; trạng thái sắp xếp được đọc nếu tính năng sắp xếp đang bật.
4. **Chỉnh sửa**: phím `Enter`/`F2` mở trình chỉnh sửa có nhãn `"Edit <column>"`; phím `Escape` đưa tiêu điểm trở lại ô.
5. **Lỗi xác thực**: thao tác lưu không hợp lệ giữ nguyên trình chỉnh sửa, lỗi được thông báo (`aria-describedby`), và thuộc tính `aria-invalid` được thiết lập.
6. **Thông báo vùng chọn**: `Shift+Arrow` mở rộng vùng chọn; hook thông báo do ứng dụng sở hữu sẽ báo cáo phạm vi vùng chọn.
7. **Thay đổi sắp xếp** và **mở rộng nhóm/hàng** thông báo trạng thái mới (văn bản do ứng dụng sở hữu hoặc thông báo của Prebuilt).
8. **Hành vi phím Tab**: mặc định `navigate` giữ tiêu điểm trong bảng; với `tabBehavior: "exit"`, phím `Tab` rời khỏi bảng lưới.
9. **RTL**: với `dir="rtl"`, các phím mũi tên di chuyển theo hướng đọc và tiêu đề/ô được đọc theo đúng thứ tự.
10. **Cảm ứng (iOS/Android)**: chạm để chọn, nhấn giữ rồi kéo để mở rộng vùng chọn, vuốt vẫn cuộn trang bình thường.

## IME (manual)

Safari và Firefox: tiếng Nhật, tiếng Trung giản thể, tiếng Hàn và tiếng Việt (Telex). Xác minh quá trình gõ tổ hợp phím (composition) không bao giờ bị xác nhận hoặc điều hướng giữa chừng, và ghi chú lại xem ký tự tổ hợp đầu tiên có được giữ lại khi gõ trực tiếp để mở trình chỉnh sửa hay không.

## Results

| Ngày | Phiên bản | Môi trường | Kết quả | Sự cố đã biết |
| ---- | --------- | ---------- | ------- | ------------- |
|      |           |            | not run |               |

Các sự cố đã biết sẽ được sao chép vào `README` của gói khi được phát hiện.
