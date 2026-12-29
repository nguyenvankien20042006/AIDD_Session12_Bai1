# Đặt phòng họp — Bản `v0.2`

**Trạng thái triển khai trên mạng:** Chưa có URL công khai (môi trường máy chưa cài CLI cloud và không có thông tin đăng nhập/token Render, Railway, Fly.io để tránh lưu bí mật trong repo). Bản `v0.2` đã được build và kiểm thử đầy đủ trên máy bằng `npm start` tại `http://localhost:5191`.

> Có thể đưa lên mạng trong vài phút bằng cách làm theo [docs/deploy.md](docs/deploy.md) rồi cập nhật URL thật ở đầu tệp này (hoặc đính kèm link video quay bản chạy `npm start` theo hướng dẫn bài tập).

## Thay đổi chính ở bản `v0.2`

- Bổ sung quy tắc từ chối hủy lịch **đã hủy** (`409` — `Lịch đặt này đã được hủy trước đó`) cho cả `single` và `following`.
- Bổ sung quy tắc từ chối hủy lịch **đã bắt đầu** (`409` — `Không thể hủy lịch đã bắt đầu`), tính theo múi giờ `Asia/Ho_Chi_Minh`.
- Bảo vệ biên cùng ngày khi hủy chuỗi lặp `scope: 'following'`: không hủy nhầm các buổi đã bắt đầu sớm hơn trong cùng ngày.
- Hiển thị lỗi hủy lịch ngay bên trong hộp thoại xác nhận (`role="alert"`) trên `Lịch của tôi` và tự tải lại danh sách khi gặp `409`.
- Giữ nguyên schema SQLite và toàn bộ dữ liệu tạo từ bản `v0.1`.

## Yêu cầu & cách chạy

- **Node.js:** `>= 22.13.0`

```bash
npm install
npm test
npm run build
npm start
```

Mở `http://localhost:5191`.

## Tài liệu & bằng chứng TDD

- Quy tắc sản phẩm: [AGENTS.md](AGENTS.md)
- Kế hoạch & tiêu chí nghiệm thu: [docs/plans/cancel-booking-rules.md](docs/plans/cancel-booking-rules.md)
- Nhật ký giao việc: [docs/delegation-log.md](docs/delegation-log.md)
- Bảng kiểm & bằng chứng đỏ/xanh/mutation: [docs/evidence/verification.md](docs/evidence/verification.md)
- Hướng dẫn triển khai & rollback: [docs/deploy.md](docs/deploy.md)
- Release notes: [CHANGELOG.md](CHANGELOG.md)
