import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { Availability } from "@/lib/availability";
import { DAY_END_MINUTE, DAY_START_MINUTE, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

const AVAILABILITY_TAG = "availability";

/**
 * Counts changes made through this server. Visitors who ask at the same moment share one
 * database read, so a new number stops them joining a read that began before the change.
 * Kept on globalThis because each route can get its own copy of this file.
 */
const counter = globalThis as typeof globalThis & { availabilityChanges?: number };

export function getAvailability(date: string) {
  return readAvailability(date, counter.availabilityChanges ?? 0);
}

/**
 * The tables and one day's booked times, shared by every visitor. Holds no customer details.
 *
 * Every route that changes a table, booking or game calls availabilityChanged(), so the
 * time limit only matters for changes made outside this website, such as in Supabase.
 * "remote" lets hosts that run several servers share one copy; elsewhere it is kept in memory.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- "changes" is part of the cache key
async function readAvailability(date: string, changes: number): Promise<Omit<Availability, "now">> {
  "use cache: remote";
  cacheTag(AVAILABILITY_TAG);
  cacheLife({ revalidate: 30, expire: 60 });

  const supabase = getSupabaseAdmin();
  const [tables, bookings] = await Promise.all([
    supabase.from("tables").select("id,name,status,is_active").order("table_number", { ascending: true }),
    supabase
      .from("bookings")
      .select("table_id,start_time,end_time")
      .in("booking_status", ["confirmed", "pending"])
      .lt("start_time", new Date(slotTimestamp(date, DAY_END_MINUTE)).toISOString())
      .gt("end_time", new Date(slotTimestamp(date, DAY_START_MINUTE)).toISOString()),
  ]);
  // Errors are never cached, so the next visitor tries again.
  if (tables.error) throw new Error(tables.error.message);
  if (bookings.error) throw new Error(bookings.error.message);

  return {
    date,
    tables: tables.data.map((table) => ({
      id: table.id,
      name: table.name,
      open: table.is_active && table.status !== "maintenance",
      inUse: table.status !== "available",
    })),
    busy: bookings.data.map((booking) => ({
      tableId: booking.table_id,
      start: Date.parse(booking.start_time),
      end: Date.parse(booking.end_time),
    })),
  };
}

/**
 * Call right after any write to tables, bookings or sessions, before checking for an error:
 * a write can succeed even when its answer gets lost.
 */
export function availabilityChanged() {
  counter.availabilityChanges = (counter.availabilityChanges ?? 0) + 1;
  revalidateTag(AVAILABILITY_TAG, { expire: 0 });
}
