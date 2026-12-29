import type { OpeningHours } from "@/lib/club-settings";

/**
 * Times are minutes from midnight of the club day. A club day runs past
 * midnight, so 12:30 AM on Friday night is minute 1470 of Friday. Opening hours
 * always fall between 6 AM and 6 AM, when one club day turns into the next.
 */
export const DAY_START_MINUTE = 6 * 60;
export const DAY_END_MINUTE = 30 * 60;
export const SLOT_MINUTES = 30;

const DAY_MINUTES = 24 * 60;
const MINUTE_MS = 60_000;

const periods = [
  { label: "Morning", from: DAY_START_MINUTE, to: 12 * 60 },
  { label: "Afternoon", from: 12 * 60, to: 17 * 60 },
  { label: "Evening", from: 17 * 60, to: 21 * 60 },
  { label: "Late night", from: 21 * 60, to: DAY_END_MINUTE },
];

/** The parts of the day the club is open for. */
export function getDayPeriods({ openingMinute, closingMinute }: OpeningHours) {
  return periods
    .map(({ label, from, to }) => ({ label, from: Math.max(from, openingMinute), to: Math.min(to, closingMinute) }))
    .filter(({ from, to }) => from < to);
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Karachi is UTC+5; the club day turns over at 6 AM, not midnight. */
export function getClubToday(now = Date.now()) {
  const offsetMinutes = 5 * 60 - DAY_START_MINUTE;
  return new Date(now + offsetMinutes * MINUTE_MS).toISOString().slice(0, 10);
}

/** The calendar date in Karachi. Use it next to a clock time; use getClubToday to group by night. */
export function getCalendarDate(timestamp: number) {
  return new Date(timestamp + 5 * 60 * MINUTE_MS).toISOString().slice(0, 10);
}

/** The exact time of a slot, as a timestamp. */
export function slotTimestamp(clubDay: string, minute: number) {
  return Date.parse(`${clubDay}T00:00:00+05:00`) + minute * MINUTE_MS;
}

/** The calendar date and clock time of a slot, as the booking API expects them. */
export function slotToDateTime(clubDay: string, minute: number) {
  const clock = minute % DAY_MINUTES;
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: minute >= DAY_MINUTES ? addDays(clubDay, 1) : clubDay,
    startTime: `${pad(Math.floor(clock / 60))}:${pad(clock % 60)}`,
  };
}

export function isWithinOpeningHours(startTime: string, duration: number, { openingMinute, closingMinute }: OpeningHours) {
  const [hours, minutes] = startTime.split(":").map(Number);
  if (hours > 23 || minutes > 59) return false;
  const clock = hours * 60 + minutes;
  const start = clock < DAY_START_MINUTE ? clock + DAY_MINUTES : clock;
  return start >= openingMinute && start % SLOT_MINUTES === 0 && start + duration <= closingMinute;
}

export function formatTime(minute: number) {
  const clock = minute % DAY_MINUTES;
  const hours = Math.floor(clock / 60);
  return `${hours % 12 || 12}:${String(clock % 60).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

/** For example "10:00 AM – 2:00 AM". */
export function formatHours({ openingMinute, closingMinute }: OpeningHours) {
  return `${formatTime(openingMinute)} – ${formatTime(closingMinute)}`;
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(`${date}T00:00:00Z`));
}

/** Clock time in Karachi for a timestamp, for example "6:30 PM". */
export function formatClock(timestamp: number) {
  return formatTime(Math.floor(timestamp / MINUTE_MS + 5 * 60) % DAY_MINUTES);
}
