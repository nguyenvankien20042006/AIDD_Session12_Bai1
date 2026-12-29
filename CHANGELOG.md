# Changelog

Mọi thay đổi đáng chú ý của ứng dụng `Đặt phòng họp` được ghi lại trong tệp này.

## [0.2.0] - 2026-12-29

### Đã thêm
- **Quy tắc từ chối hủy lịch đã hủy:** `PATCH/POST /api/bookings/:id/cancel` trả HTTP `409` với thông báo `"Lịch đặt này đã được hủy trước đó"` cho cả hủy đơn (`single`) và hủy các buổi còn lại (`following`).
- **Quy tắc từ chối hủy lịch đã bắt đầu:** Thêm module `server/booking-rules.js` (`getCurrentDateTime`, `hasBookingStarted`) kiểm tra theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, hỗ trợ `APP_TIMEZONE` và `APP_NOW` khi test). Hủy lịch có thời gian bắt đầu `<=` thời điểm hiện tại bị từ chối với HTTP `409` `"Không thể hủy lịch đã bắt đầu"`.
- **Bảo vệ biên cùng ngày cho chuỗi lặp:** Khi hủy `scope: 'following'` trên một buổi tương lai, hệ thống chỉ hủy các buổi đang `booked`, từ mốc `(date, start_time)` của buổi được chọn trở đi và chưa bắt đầu.
- **Hiển thị lỗi rõ ràng trong hộp thoại xác nhận:** `MyBookingsView.jsx` hiển thị lỗi hủy lịch ngay bên trong hộp thoại (`role="alert"`) và tự tải lại danh sách khi gặp `409`.
- **Tài liệu & kiểm thử TDD:**
  - Kế hoạch và tiêu chí nghiệm thu tại `docs/plans/cancel-booking-rules.md`.
  - Bộ test mới `tests/cancel-rules.test.js` (nâng tổng số test từ 8 lên 16).
  - Bằng chứng đỏ/xanh và thử bỏ quy tắc tại `docs/evidence/`.
  - Hướng dẫn triển khai & rollback tại `docs/deploy.md`.

### Bảo toàn dữ liệu
- Không thay đổi schema SQLite (`rooms`, `bookings`), không xóa bản ghi cũ; dữ liệu tạo từ bản `v0.1` giữ nguyên và sử dụng bình thường.

## [0.1.0] - 2026-12-29

### Baseline từ `starter-booking-app`
- Ứng dụng `Đặt phòng họp` (Node.js >= 22.13, `node:sqlite`, React 19, Vite 7).
- Hỗ trợ 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`), đặt lịch đơn, đặt lặp hằng tuần, và hủy lịch cơ bản bằng đổi trạng thái (`booked` → `cancelled`).
- 8 test tự động cơ bản (`tests/booking-basics.test.js`).
