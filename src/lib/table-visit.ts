import type { Payable } from "@/lib/payments";
import type { LiveSession } from "@/lib/sessions";

/** What a customer sees after scanning a table's QR code. Never names other customers. */
export type TableVisit = {
  now: number;
  table: { id: string; name: string };
  ratePerMinute: number;
  /** The game this phone started here, while it is running. */
  session: LiveSession | null;
  /** The last game this phone played here, once stopped. */
  bill: Payable | null;
  /** Whether a new game can start now. "booked" is a booking running now or about to begin. */
  state: "free" | "playing" | "booked" | "closed" | "unavailable";
  booking: { start: number; end: number } | null;
};

/** A new game can't start this close to somebody's booking. */
export const BOOKING_BUFFER_MS = 15 * 60_000;

export type TableQrCode = { id: string; name: string; hidden: boolean; url: string; svg: string };
/** `testAddress` is set when the codes would only open on this computer. */
export type TableQrData = { codes: TableQrCode[]; testAddress: boolean };
