/**
 * The table rate itself is a club setting (see club-settings.ts), so every
 * calculation takes it as an argument.
 */
export const BOOKING_DURATIONS = [30, 60, 90, 120, 150, 180] as const;
export const DEFAULT_DURATION = 60;

export function isBookingDuration(minutes: number) {
  return (BOOKING_DURATIONS as readonly number[]).includes(minutes);
}

export function calculateTotal(minutes: number, ratePerMinute: number) {
  return minutes * ratePerMinute;
}

export function formatPkr(amount: number) {
  return `PKR ${amount.toLocaleString("en-US")}`;
}

/** For example "90 min x PKR 7 = PKR 630". */
export function formatCalculation(minutes: number, ratePerMinute: number) {
  return `${minutes} min × ${formatPkr(ratePerMinute)} = ${formatPkr(calculateTotal(minutes, ratePerMinute))}`;
}
