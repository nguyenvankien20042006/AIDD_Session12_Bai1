const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';

export function getCurrentDateTime(nowInput = process.env.APP_NOW, timeZone = process.env.APP_TIMEZONE || DEFAULT_TIMEZONE) {
  const now = nowInput ? new Date(nowInput) : new Date();
  if (Number.isNaN(now.getTime())) {
    throw new Error(`Invalid APP_NOW value: ${nowInput}`);
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = Object.fromEntries(formatter.formatToParts(now).map((part) => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function hasBookingStarted(booking, now = getCurrentDateTime()) {
  if (!booking?.date || !booking?.startTime) return false;
  if (booking.date < now.date) return true;
  if (booking.date > now.date) return false;
  return booking.startTime <= now.time;
}
