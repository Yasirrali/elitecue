import type { OpeningHours } from "@/lib/club-settings";
import { formatClock, getClubToday, slotTimestamp } from "@/lib/schedule";
import { BOOKING_BUFFER_MS } from "@/lib/table-visit";

/** What anyone may know about the tables on one day. Never names customers. */
export type Availability = {
  date: string;
  now: number;
  /** `open` tables can be booked online. `inUse` means someone is playing, or staff are holding it. */
  tables: { id: string; name: string; open: boolean; inUse: boolean }[];
  busy: { tableId: string; start: number; end: number }[];
};

/** Pages preload this address, so the answer is already on its way while their scripts load. */
export const TODAY_URL = "/api/availability";

/** One day's availability, or today's by the club's clock when no day is given. */
export async function loadAvailability(day: string | null, signal: AbortSignal): Promise<Availability> {
  const get = async (url: string) => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Unable to load availability (${response.status})`);
    return response.json() as Promise<Availability>;
  };
  if (day && day !== getClubToday()) return get(`${TODAY_URL}?date=${day}`);
  const today = await get(TODAY_URL);
  // A phone with the wrong date disagrees with the club about which day is today.
  return day && today.date !== day ? get(`${TODAY_URL}?date=${day}`) : today;
}

/** Today's tables as a customer sees them: whether each is free to play on now, and until when. */
export function describeTables({ now, tables, busy }: Availability, { openingMinute, closingMinute }: OpeningHours) {
  const today = getClubToday(now);
  return {
    clubOpen: now >= slotTimestamp(today, openingMinute) && now < slotTimestamp(today, closingMinute),
    tables: tables.filter((table) => table.open).map(({ id, name, inUse }) => {
      const bookings = busy.filter((slot) => slot.tableId === id && slot.end > now).sort((a, b) => a.start - b.start);
      // Bookings that follow on from each other count as one, so "until" is when the table really frees up.
      let bookedUntil = now;
      for (const { start, end } of bookings) {
        if (start - bookedUntil <= BOOKING_BUFFER_MS) bookedUntil = Math.max(bookedUntil, end);
      }
      if (inUse) return { id, name, free: false, text: "In use" };
      if (bookedUntil > now) return { id, name, free: false, text: `Booked until ${formatClock(bookedUntil)}` };
      return { id, name, free: true, text: bookings.length ? `Free until ${formatClock(bookings[0].start)}` : "Free now" };
    }),
  };
}
