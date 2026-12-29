# Bảng kiểm bản 0.2 (`docs/evidence/verification.md`)

**Link chạy:** Chưa có URL công khai (máy không cài CLI cloud `render`/`railway`/`flyctl`/`vercel`/`netlify` và không có thông tin đăng nhập/token hosting; không đưa khóa vào repo). Đã kiểm chứng bản production cục bộ bằng `npm start` tại `http://localhost:5191`. Xem [docs/deploy.md](../deploy.md) để triển khai thật.
**Commit code xanh cuối cùng:** `efdba07` | **Commit gắn tag `v0.2`:** commit phát hành chứa tệp này (`HEAD` tại thời điểm gắn tag `v0.2`, xem `git show v0.2`).

## Đỏ rồi xanh

| Task | Test trượt lúc đỏ (tên, lý do) | Kết quả lúc xanh | `git diff` tệp test trống? |
|---|---|---|---|
| Task 1: Từ chối hủy lịch đã hủy (`red-1.txt` → `green-1.txt`) | 1. `hủy lại lịch đơn đã hủy trả 409 và giữ nguyên trạng thái` (`200 !== 409`)<br>2. `hủy các buổi còn lại từ một buổi đã hủy trả 409 và không hủy các buổi sau` (`200 !== 409`) | 10/10 pass (`exit 0`) | Có (`TEST_DIFF_LENGTH=0`) |
| Task 2: Từ chối hủy lịch đã bắt đầu (`red-2.txt` → `green-2.txt`) | 1. `hủy lịch đơn đã qua ngày trả 409 và giữ trạng thái booked` (`200 !== 409`)<br>2. `hủy lịch đơn đúng thời điểm bắt đầu trả 409 và giữ trạng thái booked` (`200 !== 409`)<br>3. `hủy các buổi còn lại từ một buổi đã bắt đầu trả 409 và không hủy các buổi sau` (`200 !== 409`)<br>*(Ghi chú: test hồi quy `hủy lịch đơn trước giờ bắt đầu 1 phút thành công và mở lại khung giờ` xanh ngay từ lúc đỏ nên không dùng để chứng minh quy tắc mới.)* | 14/14 pass (`exit 0`) | Có (`TEST_DIFF_LENGTH=0`) |
| Task 3: Biên cùng ngày chuỗi lặp & thông báo lỗi trong hộp thoại (`red-3.txt` → `green-3.txt`) | 1. `hủy các buổi còn lại cùng ngày không hủy buổi đã bắt đầu sớm hơn trong ngày đó` (`actual: [1, 2, 3]` vs `expected: [2, 3]`)<br>2. `MyBookingsView hiển thị thông báo lỗi hủy lịch bên trong hộp thoại xác nhận` (thiếu `role="alert"` trong hộp thoại) | 16/16 pass (`exit 0`) | Có (`TEST_DIFF_LENGTH=0`) |

## Thử bỏ quy tắc

Bằng chứng chi tiết: [mutation-started-rule.txt](mutation-started-rule.txt).

| Quy tắc tạm bỏ | Test nào trượt | Đã khôi phục? |
|---|---|---|
| Kiểm tra `hasBookingStarted(existing)` trong `server/index.js` | 3/16 test trượt (`200 !== 409`):<br>• `hủy lịch đơn đã qua ngày trả 409 và giữ trạng thái booked`<br>• `hủy lịch đơn đúng thời điểm bắt đầu trả 409 và giữ trạng thái booked`<br>• `hủy các buổi còn lại từ một buổi đã bắt đầu trả 409 và không hủy các buổi sau` | Có (`git restore server/index.js`, chạy lại `npm test` đạt 16/16 pass) |

## Thử trên trình duyệt

Ngày kiểm thử: `29/12/2026` trên `http://localhost:5191` (bản `npm run build` + `npm start`).

| Tiêu chí | Ở máy | Trên mạng |
|---|---|---|
| AC1 — Đặt lịch tương lai (`Họp kế hoạch 2027`, `05/01/2027`, `09:00–10:00`, `Phòng Sen`), kiểm slot trên `Phòng họp`, hủy lịch, reload vẫn `Đã hủy`, slot trở về `Còn trống cả ngày` | Đạt | Chưa deploy (xem ghi chú đầu tệp) |
| AC2 — Không hủy lại lịch đã hủy (`PATCH /api/bookings/4/cancel` trả `409` `"Lịch đặt này đã được hủy trước đó"`; thẻ `Đã hủy` trên UI không còn nút `Hủy lịch`) | Đạt | Chưa deploy (xem ghi chú đầu tệp) |
| AC3 — Từ chối hủy lịch đã bắt đầu (`Họp nhóm tuần`, `14/12/2026`): bấm `Quay lại` giữ `Đã đặt`; bấm `Xác nhận hủy` hiện hộp lỗi đỏ `"Không thể hủy lịch đã bắt đầu"`, reload vẫn `Đã đặt` | Đạt | Chưa deploy (xem ghi chú đầu tệp) |
| AC4 — Từ chối hủy `following` từ buổi đã hủy hoặc đã bắt đầu (kiểm qua `npm test`, API trả `409`, không hủy các buổi sau) | Đạt (`npm test`) | Chưa deploy (xem ghi chú đầu tệp) |
| AC5 — Hủy `following` cùng ngày không hủy buổi đã bắt đầu sớm hơn (kiểm qua `npm test` với `APP_NOW=2026-12-29T10:00:00+07:00`) | Đạt (`npm test`) | Chưa deploy (xem ghi chú đầu tệp) |
| AC6 — Điều hướng 3 màn hình, màu chủ đạo `#b3121b`, ngày `DD/MM/YYYY`, dạng thẻ card, giữ nguyên dữ liệu `v0.1` | Đạt | Chưa deploy (xem ghi chú đầu tệp) |

## Dữ liệu từ bản 0.1

- Dữ liệu mẫu tạo từ `v0.1` vẫn hiển thị đầy đủ trên `Lịch của tôi`:
  - `Họp nhóm tuần` · `Phòng Sen` · `14/12/2026 · 09:00–10:00` · `Đã đặt`
  - `Demo cho khách` · `Phòng Mai` · `15/12/2026 · 14:00–15:30` · `Đã đặt`
- Không thay đổi cấu trúc bảng SQLite (`rooms`, `bookings`), không xóa dòng nào.
- Bản ghi `Họp kế hoạch 2027` (`05/01/2027`) sau khi hủy vẫn nằm trong DB với trạng thái `cancelled` và giữ nguyên sau khi tải lại trang.

## Cách quay lại bản 0.1

1. Vì `v0.2` không đổi schema SQLite và không xóa dữ liệu, quay lại `v0.1` giữ nguyên toàn bộ file dữ liệu `DB_PATH`.
2. Trên cloud (Render/Railway): chọn bản deploy của tag `v0.1` (`a2e33c2`) và bấm **Rollback / Redeploy**.
3. Hoặc bằng Git trên VPS/máy cá nhân:
   ```bash
   git fetch --tags
   git checkout v0.1
   npm ci && npm run build
   npm start
   ```
4. Kiểm tra lại `GET /api/health` trả `{"ok":true}` và dữ liệu trên `Lịch của tôi` hiển thị bình thường.
