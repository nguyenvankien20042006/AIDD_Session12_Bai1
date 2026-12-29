# Hướng dẫn triển khai (`deploy.md`)

## 1. Yêu cầu hệ thống

- **Node.js:** `>= 22.13.0` (bắt buộc để dùng `node:sqlite` tích hợp sẵn).
- **Lưu trữ bền vững:** SQLite file (`server/data.db` hoặc đường dẫn tùy chỉnh qua biến môi trường `DB_PATH`). Khi triển khai lên nền tảng cloud có filesystem tạm (ephemeral), **bắt buộc gắn Persistent Disk/Volume** trỏ tới thư mục chứa `DB_PATH` để không mất dữ liệu khi restart hoặc redeploy.
- **Múi giờ:** Đặt `APP_TIMEZONE=Asia/Ho_Chi_Minh` (đã là mặc định) để quy tắc *"không hủy lịch đã bắt đầu"* so sánh đúng giờ Việt Nam ngay cả khi máy chủ cloud chạy UTC.

## 2. Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `5191` | Cổng HTTP lắng nghe (`0.0.0.0` / nền tảng tự cấp) |
| `DB_PATH` | `server/data.db` | Đường dẫn tệp cơ sở dữ liệu SQLite |
| `APP_TIMEZONE` | `Asia/Ho_Chi_Minh` | Múi giờ chuẩn dùng cho quy tắc nghiệp vụ hủy lịch |
| `APP_NOW` | *(không đặt khi chạy thật)* | Chỉ dùng khi chạy test để cố định mốc thời gian hiện tại (ISO 8601) |

> Không đưa khóa API, mật khẩu, token hoặc file `.db` chứa dữ liệu thật vào repo Git.

## 3. Chạy bản production ở máy cá nhân

```bash
npm install
npm test
npm run build
npm start
```

Mở `http://localhost:5191` và kiểm tra endpoint sức khỏe:

```bash
curl http://localhost:5191/api/health
# Kết quả mong đợi: {"ok":true}
```

## 4. Triển khai lên mạng (Render / Railway / VPS)

### Phương án A: Render (Web Service + Persistent Disk)
1. Kết nối repo GitHub `AIDD_Session12_Bai1`, chọn nhánh `main` (hoặc đúng tag phát hành `v0.2`).
2. Cấu hình Runtime: **Node** (phiên bản `22.13` trở lên; có thể đặt `NODE_VERSION=22.16.0` hoặc dùng `.node-version`).
3. **Build Command:** `npm ci && npm run build`
4. **Start Command:** `npm start`
5. **Health Check Path:** `/api/health`
6. Thêm **Persistent Disk** gắn tại `/data` (ví dụ 1 GB).
7. Thiết lập biến môi trường:
   - `DB_PATH=/data/booking.db`
   - `APP_TIMEZONE=Asia/Ho_Chi_Minh`
8. Deploy và mở URL dịch vụ để kiểm tra 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`) cùng dữ liệu cũ.

### Phương án B: Railway / Fly.io
- Tạo service từ repo GitHub, mount Volume tại `/data`.
- Đặt biến môi trường `DB_PATH=/data/booking.db`, `APP_TIMEZONE=Asia/Ho_Chi_Minh`.
- Build: `npm ci && npm run build`; Start: `npm start`.
- Healthcheck: `GET /api/health`.

### Phương án C: VPS (Linux + systemd / PM2)
```bash
git clone https://github.com/nguyenvankien20042006/AIDD_Session12_Bai1.git
cd AIDD_Session12_Bai1
git checkout v0.2
npm ci
npm run build
DB_PATH=/var/lib/meeting-room-booking/data.db APP_TIMEZONE=Asia/Ho_Chi_Minh PORT=5191 npm start
```

## 5. Cách kiểm tra sau triển khai

1. `GET /api/health` trả `200` với `{"ok":true}`.
2. Trang `Lịch của tôi` hiển thị dữ liệu cũ (`Họp nhóm tuần`, `Demo cho khách`).
3. Thử hủy lịch đã bắt đầu `Họp nhóm tuần` (`14/12/2026`) → hộp thoại báo `"Không thể hủy lịch đã bắt đầu"`, trạng thái vẫn `Đã đặt`.
4. Tạo lịch tương lai mới, kiểm slot trên `Phòng họp`, hủy lịch → thẻ chuyển `Đã hủy` và slot được mở lại.

## 6. Cách quay lại bản `v0.1` (Rollback)

Do bản `v0.2` **không thay đổi schema SQLite** và không xóa dữ liệu, việc quay lại `v0.1` rất an toàn:

- Trên nền tảng cloud (Render/Railway): chọn bản deploy cũ của commit `v0.1` (`a2e33c2`) và bấm **Rollback / Redeploy**.
- Hoặc bằng Git trên VPS:
  ```bash
  git fetch --tags
  git checkout v0.1
  npm ci && npm run build
  # Khởi động lại dịch vụ (giữ nguyên file DB_PATH hiện có)
  ```
- Kiểm tra lại `GET /api/health` và danh sách lịch trên `Lịch của tôi`.
