# Kế hoạch: Quy tắc từ chối khi hủy lịch (`cancel-booking-rules`)

## 1. Mục tiêu & bối cảnh

Bản `v0.1` đã cho phép hủy lịch bằng cách đổi trạng thái `booked` → `cancelled`, nhưng API `PATCH/POST /api/bookings/:id/cancel` hiện chưa kiểm tra điều kiện nghiệp vụ:
- Gọi hủy lại một lịch đã ở trạng thái `cancelled` vẫn trả `200 OK` (và với `scope: 'following'` còn hủy tiếp các buổi sau trong chuỗi).
- Gọi hủy một lịch đã bắt đầu (hoặc đã qua ngày giờ họp) vẫn trả `200 OK` và đổi trạng thái thành `cancelled`.
- Trên giao diện `Lịch của tôi`, khi API trả lỗi `409`, thông báo lỗi nằm phía sau hộp thoại xác nhận (`modal-backdrop`) nên người dùng khó nhìn thấy lý do bị từ chối.

Bản `v0.2` bổ sung quy tắc từ chối khi hủy để bảo vệ dữ liệu đang có và phản hồi lỗi rõ ràng bằng tiếng Việt trên giao diện.

---

## 2. Tiêu chí nghiệm thu (Acceptance Criteria)

### AC1 — Hủy lịch đơn chưa bắt đầu thành công (trường hợp thành công)
- **Làm gì:** Tạo một lịch mới trong tương lai (ví dụ `Phòng Sen`, tiêu đề `Họp kế hoạch 2027`, ngày `05/01/2027`, `09:00–10:00`). Vào `Lịch của tôi`, bấm `Hủy lịch` → `Xác nhận hủy`.
- **Thấy gì:** API trả `200` với `status: 'cancelled'`. Thẻ không bị xóa mà đổi sang nhãn `Đã hủy`, nút `Hủy lịch` biến mất. Tải lại trang vẫn còn thẻ `Đã hủy`. Vào `Phòng họp` lọc ngày `05/01/2027`, `Phòng Sen` hiển thị `Còn trống cả ngày`.

### AC2 — Từ chối hủy lịch đã hủy (trường hợp bị từ chối)
- **Làm gì:** Gọi `PATCH /api/bookings/:id/cancel` (với `scope: 'single'`) lần thứ hai lên một lịch đã có trạng thái `cancelled` (ví dụ lịch `Họp kế hoạch 2027` vừa hủy ở AC1).
- **Thấy gì:** API trả `409` với `{error: 'Lịch đặt này đã được hủy trước đó'}`. Trạng thái trong CSDL vẫn giữ `cancelled`. Trên giao diện `Lịch của tôi`, thẻ `Đã hủy` không còn nút `Hủy lịch`.

### AC3 — Từ chối hủy lịch đã bắt đầu / đã qua (trường hợp bị từ chối)
- **Làm gì:** Trên `Lịch của tôi`, bấm `Hủy lịch` trên lịch dữ liệu v0.1 `Họp nhóm tuần` (`14/12/2026 · 09:00–10:00`, đã qua so với ngày hiện tại `29/12/2026`). Ở hộp thoại xác nhận, bấm `Quay lại` trước; sau đó mở lại và bấm `Xác nhận hủy`. Ngoài ra gọi API với lịch bắt đầu đúng thời điểm hiện tại (`startTime == now`, cấu hình qua biến môi trường `APP_NOW` khi test).
- **Thấy gì:** Khi bấm `Quay lại`, lịch giữ nguyên `Đã đặt`. Khi bấm `Xác nhận hủy`, API trả `409` với `{error: 'Không thể hủy lịch đã bắt đầu'}`. Hộp thoại hiển thị rõ thông báo lỗi tiếng Việt `Không thể hủy lịch đã bắt đầu`, thẻ vẫn giữ trạng thái `Đã đặt` sau khi tải lại trang.

### AC4 — Từ chối hủy chuỗi lặp (`scope: 'following'`) khi lịch được chọn đã hủy hoặc đã bắt đầu (trường hợp bị từ chối)
- **Làm gì:** Có chuỗi lặp gồm các buổi `booked`. (a) Gọi `PATCH /api/bookings/:id/cancel` với `{scope: 'following'}` lên một buổi đã `cancelled`; (b) gọi với `{scope: 'following'}` lên một buổi đã bắt đầu (`start <= now`).
- **Thấy gì:** Cả hai đều trả `409` với thông báo tiếng Việt tương ứng (`Lịch đặt này đã được hủy trước đó` hoặc `Không thể hủy lịch đã bắt đầu`). Không có buổi nào khác trong chuỗi bị đổi sang `cancelled`.

### AC5 — Hủy chuỗi lặp (`scope: 'following'`) chỉ hủy các buổi từ lịch được chọn trở đi và chưa bắt đầu (trường hợp biên)
- **Làm gì:** Đặt mốc thời gian `APP_NOW = 2026-12-29T10:00:00+07:00`. Tạo chuỗi hoặc các bản ghi cùng `series_id` gồm: một buổi cùng ngày nhưng đã bắt đầu (`2026-12-29 09:00–09:30`), một buổi tương lai trong cùng ngày (`2026-12-29 11:00–12:00`), một buổi tuần sau (`2027-01-05 11:00–12:00`). Gọi hủy `{scope: 'following'}` tại buổi `2026-12-29 11:00–12:00`.
- **Thấy gì:** API trả `200`, chỉ hủy buổi `2026-12-29 11:00–12:00` và `2027-01-05 11:00–12:00`. Buổi đã bắt đầu `2026-12-29 09:00–09:30` vẫn giữ `booked`.

### AC6 — Giữ nguyên dữ liệu từ bản `v0.1` và tuân thủ `AGENTS.md`
- **Làm gì:** Khởi động bản `v0.2` trên CSDL đã tạo từ `v0.1` (`Họp nhóm tuần` `14/12/2026`, `Demo cho khách` `15/12/2026` của `Nam`, `Phỏng vấn` `14/12/2026` của `Hà`).
- **Thấy gì:** Không mất dữ liệu, không đổi schema bảng `bookings`/`rooms`. Giao diện giữ đúng màu `#b3121b`, ngày `DD/MM/YYYY`, dạng thẻ card, xác nhận bằng tiếng Việt, không thêm đăng nhập hay quản lý phòng.

---

## 3. Cách giữ dữ liệu đang có

- **Không thay đổi cấu trúc bảng SQLite** (`rooms`, `bookings`), không chạy migration phá hủy hay xóa dòng.
- Dùng `status` (`booked`/`cancelled`), `date` (`YYYY-MM-DD`), `start_time` (`HH:MM`), `series_id` hiện có.
- `server/data.db` tiếp tục nằm trong `.gitignore`; test luôn chạy trên SQLite tạm qua `tests/support/app-server.js`.
- Để kiểm thử chính xác biên thời gian mà không phụ thuộc đồng hồ máy, thêm hàm lấy thời điểm hiện tại theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, tùy chọn ghi đè qua biến môi trường `APP_TIMEZONE` và `APP_NOW` khi chạy test). Mặc định khi chạy thật vẫn dùng đồng hồ hệ thống `new Date()`.

---

## 4. Danh sách task (TDD: Đỏ → Xanh)

### Task 1: Từ chối hủy lịch đã hủy (`already cancelled`)
- **Test cần viết (`tests/cancel-rules.test.js`):**
  - `hủy lại lịch đơn đã hủy trả 409 và giữ nguyên trạng thái`
  - `hủy các buổi còn lại từ một buổi đã hủy trả 409 và không hủy các buổi sau`
- **Code cần sửa (sau khi đỏ):**
  - Trong `server/index.js`, kiểm tra `if (existing.status === 'cancelled')` và trả `409` `{error: 'Lịch đặt này đã được hủy trước đó'}` trước cả nhánh `single` và `following`.
- **Cách kiểm trên trình duyệt:**
  - Thử hủy một lịch mới tương lai, kiểm thẻ chuyển `Đã hủy` và không còn nút `Hủy lịch`. Kiểm qua DevTools/API gọi hủy lần 2 nhận `409`.

### Task 2: Từ chối hủy lịch đã bắt đầu (`already started`)
- **Test cần viết (bổ sung vào `tests/cancel-rules.test.js`):**
  - `hủy lịch đơn đã qua ngày trả 409 và giữ trạng thái booked`
  - `hủy lịch đơn đúng thời điểm bắt đầu (start == now) trả 409`
  - `hủy các buổi còn lại từ một buổi đã bắt đầu trả 409 và không hủy các buổi sau`
  - `hủy lịch đơn trước giờ bắt đầu 1 phút thành công và mở lại khung giờ` (test hồi quy bảo vệ luồng đúng; ghi chú rõ trong nhật ký nếu xanh sẵn ở bước đỏ)
- **Code cần sửa (sau khi đỏ):**
  - Tạo helper `server/booking-rules.js` (chứa `getCurrentVietnamDateTime`, `hasBookingStarted`) và dùng trong `server/index.js` để kiểm tra trước khi hủy. Nếu `hasBookingStarted(existing, now)` trả `true`, trả `409` `{error: 'Không thể hủy lịch đã bắt đầu'}`.
- **Cách kiểm trên trình duyệt:**
  - Trên `Lịch của tôi`, bấm `Hủy lịch` ở thẻ dữ liệu `v0.1` `Họp nhóm tuần` (`14/12/2026`), bấm `Xác nhận hủy`, xác nhận bị từ chối và giữ nguyên `Đã đặt`.

### Task 3: Bảo vệ biên cùng ngày cho chuỗi lặp & hiển thị lỗi rõ ràng trong hộp thoại xác nhận
- **Test cần viết (bổ sung vào `tests/cancel-rules.test.js`):**
  - `hủy các buổi còn lại ở buổi tương lai cùng ngày không hủy buổi đã bắt đầu sớm hơn trong ngày đó`
  - `MyBookingsView hiển thị thông báo lỗi hủy lịch bên trong hộp thoại xác nhận` (kiểm tra cấu trúc/hành vi bằng test Node để chắc chắn khi bị từ chối `409`, hộp thoại hiển thị `role="alert"` chứa thông báo lỗi, và tải lại danh sách khi gặp `409`).
- **Code cần sửa (sau khi đỏ):**
  - Trong `server/index.js`, nhánh `scope === 'following'` chỉ chọn và cập nhật các dòng thỏa `(date > ? OR (date = ? AND start_time >= ?)) AND status = 'booked'` và chưa bắt đầu.
  - Trong `src/MyBookingsView.jsx`, thêm state `cancelError` hiển thị ngay bên trong hộp thoại xác nhận (`role="alert"`), xóa lỗi khi mở/đóng hộp thoại, và tự gọi `loadBookings()` khi API trả `409` để đồng bộ trạng thái mới nhất (ví dụ tab khác đã hủy trước).
  - Trong `src/styles.css`, bổ sung style gọn cho `.modal-error` (màu `#b3121b`, dễ đọc trên điện thoại).
- **Cách kiểm trên trình duyệt:**
  - Trên `Lịch của tôi`, bấm `Hủy lịch` cho `Họp nhóm tuần` (`14/12/2026`) → thấy hộp thoại tiếng Việt → bấm `Quay lại` (không đổi) → bấm `Hủy lịch` → `Xác nhận hủy` → thấy thông báo `Không thể hủy lịch đã bắt đầu` ngay trong hộp thoại (không bị che khuất).
