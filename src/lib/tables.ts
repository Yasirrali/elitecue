import { z } from "zod";

export const tableNameSchema = z.string().trim().min(1, "Enter a name for the table.").max(30, "Use 30 characters or fewer.");

export type ManagedTable = {
  id: string;
  number: number;
  name: string;
  status: "available" | "occupied" | "reserved" | "maintenance";
  /** Hidden tables stay in reports but can't be booked or played on. */
  hidden: boolean;
  playing: { customerName: string; start: number } | null;
  /** The booking running now, or the next one on any day. */
  booking: { customerName: string; start: number; end: number } | null;
  bookingsToday: number;
  /** Bookings that haven't finished yet, on any day. */
  upcoming: number;
};

export type TablesData = { now: number; tables: ManagedTable[] };
