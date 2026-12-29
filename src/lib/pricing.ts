/**
 * The only place the table rate is set. Every page, the booking API and the
 * seed data read it from here; `tables.hourly_rate` in the database is a copy
 * that the server refreshes before it prices a booking or session.
 */
export const RATE_PER_MINUTE = 7;
export const RATE_PER_HOUR = RATE_PER_MINUTE * 60;

export const BOOKING_DURATIONS = [30, 60, 90, 120, 150, 180] as const;
export const DEFAULT_DURATION = 60;

export function isBookingDuration(minutes: number) {
  return (BOOKING_DURATIONS as readonly number[]).includes(minutes);
}

export function calculateTotal(minutes: number) {
  return minutes * RATE_PER_MINUTE;
}

export function formatPkr(amount: number) {
  return `PKR ${amount.toLocaleString("en-US")}`;
}

/** For example "90 min x PKR 7 = PKR 630". */
export function formatCalculation(minutes: number) {
  return `${minutes} min × ${formatPkr(RATE_PER_MINUTE)} = ${formatPkr(calculateTotal(minutes))}`;
}
