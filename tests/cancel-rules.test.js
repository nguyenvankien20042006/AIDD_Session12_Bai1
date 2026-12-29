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
