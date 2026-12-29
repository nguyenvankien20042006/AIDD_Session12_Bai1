import assert from 'node:assert/strict';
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
