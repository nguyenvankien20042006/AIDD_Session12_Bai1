import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => {
  app = await startTestServer({APP_NOW: '2026-12-29T10:00:00+07:00'});
});
after(async () => {
  await app.stop();
});

test('hủy lại lịch đơn đã hủy trả 409 và giữ nguyên trạng thái', async () => {
  const created = await app.book({date: '2099-07-01', title: 'Lịch đã hủy đơn'});
  assert.equal(created.status, 201);
  const target = (await app.listBookings()).find((item) => item.title === 'Lịch đã hủy đơn');

  const firstCancel = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(firstCancel.status, 200);

  const secondCancel = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(secondCancel.status, 409);
  assert.equal(secondCancel.body.error, 'Lịch đặt này đã được hủy trước đó');

  const saved = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(saved.status, 'cancelled');
});

test('hủy các buổi còn lại từ một buổi đã hủy trả 409 và không hủy các buổi sau', async () => {
  const created = await app.book({
    date: '2099-08-03',
    title: 'Chuỗi kiểm hủy lặp',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);

  const seriesBookings = (await app.listBookings())
    .filter((item) => item.title === 'Chuỗi kiểm hủy lặp')
    .sort((a, b) => a.date.localeCompare(b.date));
  assert.equal(seriesBookings.length, 3);

  const firstCancel = await app.api(`/api/bookings/${seriesBookings[0].id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(firstCancel.status, 200);

  const secondCancel = await app.api(`/api/bookings/${seriesBookings[0].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(secondCancel.status, 409);
  assert.equal(secondCancel.body.error, 'Lịch đặt này đã được hủy trước đó');

  const refreshed = (await app.listBookings())
    .filter((item) => item.title === 'Chuỗi kiểm hủy lặp')
    .sort((a, b) => a.date.localeCompare(b.date));
  assert.equal(refreshed[0].status, 'cancelled');
  assert.equal(refreshed[1].status, 'booked');
  assert.equal(refreshed[2].status, 'booked');
});

test('hủy lịch đơn đã qua ngày trả 409 và giữ trạng thái booked', async () => {
  const seeded = (await app.listBookings()).find((item) => item.title === 'Họp nhóm tuần');
  assert.ok(seeded, 'Cần có lịch mẫu v0.1 Họp nhóm tuần');

  const response = await app.api(`/api/bookings/${seeded.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 409);
  assert.equal(response.body.error, 'Không thể hủy lịch đã bắt đầu');

  const saved = (await app.listBookings()).find((item) => item.id === seeded.id);
  assert.equal(saved.status, 'booked');
});

test('hủy lịch đơn đúng thời điểm bắt đầu trả 409 và giữ trạng thái booked', async () => {
  const created = await app.book({
    roomId: 2,
    date: '2026-12-29',
    startTime: '10:00',
    endTime: '11:00',
    title: 'Họp đúng giờ bắt đầu',
  });
  assert.equal(created.status, 201);
  const target = (await app.listBookings()).find((item) => item.title === 'Họp đúng giờ bắt đầu');

  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 409);
  assert.equal(response.body.error, 'Không thể hủy lịch đã bắt đầu');

  const saved = (await app.listBookings()).find((item) => item.id === target.id);
  assert.equal(saved.status, 'booked');
});

test('hủy các buổi còn lại từ một buổi đã bắt đầu trả 409 và không hủy các buổi sau', async () => {
  const created = await app.book({
    roomId: 3,
    date: '2026-12-22',
    startTime: '10:00',
    endTime: '11:00',
    title: 'Chuỗi bắt đầu quá khứ',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);

  const series = (await app.listBookings())
    .filter((item) => item.title === 'Chuỗi bắt đầu quá khứ')
    .sort((a, b) => a.date.localeCompare(b.date));
  assert.equal(series.length, 3);

  const response = await app.api(`/api/bookings/${series[0].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(response.status, 409);
  assert.equal(response.body.error, 'Không thể hủy lịch đã bắt đầu');

  const refreshed = (await app.listBookings())
    .filter((item) => item.title === 'Chuỗi bắt đầu quá khứ')
    .sort((a, b) => a.date.localeCompare(b.date));
  assert.equal(refreshed[0].status, 'booked');
  assert.equal(refreshed[1].status, 'booked');
  assert.equal(refreshed[2].status, 'booked');
});

test('hủy lịch đơn trước giờ bắt đầu 1 phút thành công và mở lại khung giờ', async () => {
  const created = await app.book({
    roomId: 1,
    date: '2026-12-29',
    startTime: '10:01',
    endTime: '11:00',
    title: 'Họp sắp diễn ra',
  });
  assert.equal(created.status, 201);
  const target = (await app.listBookings()).find((item) => item.title === 'Họp sắp diễn ra');

  const response = await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'cancelled');

  const rooms = (await app.api('/api/rooms?date=2026-12-29')).body;
  const room1 = rooms.find((room) => room.id === 1);
  assert.equal(room1.bookedSlots.some((slot) => slot.startTime === '10:01'), false);
});

test('hủy các buổi còn lại cùng ngày không hủy buổi đã bắt đầu sớm hơn trong ngày đó', async () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'booking-series-edge-'));
  const dbPath = join(tempDir, 'edge.db');
  const seedDb = new DatabaseSync(dbPath);
  seedDb.exec(`
    CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT NOT NULL, capacity INTEGER NOT NULL);
    CREATE TABLE bookings (
      id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id), owner TEXT NOT NULL,
      title TEXT NOT NULL, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'booked', series_id TEXT
    );
    INSERT INTO rooms (id, name, capacity) VALUES (1, 'Phòng Sen', 6);
    INSERT INTO bookings (id, room_id, owner, title, date, start_time, end_time, status, series_id) VALUES
      (1, 1, 'Nam', 'Chuỗi cùng ngày', '2026-12-29', '09:00', '09:30', 'booked', 'series-edge-1'),
      (2, 1, 'Nam', 'Chuỗi cùng ngày', '2026-12-29', '11:00', '12:00', 'booked', 'series-edge-1'),
      (3, 1, 'Nam', 'Chuỗi cùng ngày', '2027-01-05', '11:00', '12:00', 'booked', 'series-edge-1');
  `);
  seedDb.close();

  const edgeApp = await startTestServer({DB_PATH: dbPath, APP_NOW: '2026-12-29T10:00:00+07:00'});
  try {
    const response = await edgeApp.api('/api/bookings/2/cancel', 'PATCH', {scope: 'following'});
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.cancelledIds, [2, 3]);

    const rows = (await edgeApp.listBookings()).sort((a, b) => a.id - b.id);
    assert.equal(rows[0].status, 'booked');
    assert.equal(rows[1].status, 'cancelled');
    assert.equal(rows[2].status, 'cancelled');
  } finally {
    await edgeApp.stop();
    rmSync(tempDir, {recursive: true, force: true});
  }
});

test('MyBookingsView hiển thị thông báo lỗi hủy lịch bên trong hộp thoại xác nhận', () => {
  const source = readFileSync(new URL('../src/MyBookingsView.jsx', import.meta.url), 'utf8');
  assert.match(source, /role="alert"/, 'Hộp thoại xác nhận cần vùng thông báo lỗi role="alert"');
  assert.match(source, /cancelError/, 'Cần state lỗi riêng hiển thị ngay trong hộp thoại xác nhận');
  assert.match(source, /response\.status === 409/, 'Cần tải lại danh sách khi gặp lỗi xung đột 409');
});
