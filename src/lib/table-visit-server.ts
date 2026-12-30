import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readClubSettings } from "@/lib/club-settings-server";
import type { SessionRow, TableRow } from "@/lib/database.types";
import { describeFinished } from "@/lib/payments-server";
import { getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";
import { BOOKING_BUFFER_MS, type TableVisit } from "@/lib/table-visit";

const BILL_SHOWN_MS = 12 * 60 * 60_000;

/**
 * Signatures made with the site's secret stand in for a login: the QR code proves
 * the visitor has seen the table, and the cookie proves this phone started the game.
 * Changing AUTH_SECRET makes every printed code stop working.
 */
function sign(purpose: "table" | "session", id: string) {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error("Set AUTH_SECRET to use table QR codes.");
  return createHmac("sha256", secret).update(`${purpose}-qr:${id}`).digest("base64url").slice(0, 22);
}

function matches(actual: string, expected: string) {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function tableQrPath(table: Pick<TableRow, "id" | "table_number">) {
  return `/table?n=${table.table_number}&k=${sign("table", table.id)}`;
}

/** The table for a scanned code, or null when the code is not genuine. */
export async function findScannedTable(number: number, key: string): Promise<TableRow | null> {
  if (!Number.isInteger(number) || number < 1 || number > 100_000) return null;
  const { data, error } = await getSupabaseAdmin().from("tables").select("*").eq("table_number", number).maybeSingle();
  if (error) throw error;
  return data && matches(key, sign("table", data.id)) ? data : null;
}

export const visitCookieName = (table: TableRow) => `eb-table-${table.table_number}`;
export const visitCookieValue = (sessionId: string) => `${sessionId}.${sign("session", sessionId)}`;

/** The session this phone started on this table, if any. */
export async function findOwnSession(table: TableRow, cookie: string | undefined): Promise<SessionRow | null> {
  const [id, signature] = cookie?.split(".") ?? [];
  if (!id || !signature || !matches(signature, sign("session", id))) return null;
  const { data, error } = await getSupabaseAdmin().from("sessions").select("*").eq("id", id).eq("table_id", table.id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getTableVisit(table: TableRow, own: SessionRow | null): Promise<TableVisit> {
  const now = Date.now();
  const supabase = getSupabaseAdmin();
  const [settings, live, bookings] = await Promise.all([
    readClubSettings(),
    supabase.from("sessions").select("id").eq("table_id", table.id).in("session_status", ["active", "paused"]).limit(1),
    supabase.from("bookings").select("start_time,end_time").eq("table_id", table.id)
      .in("booking_status", ["confirmed", "pending"]).gt("end_time", new Date(now).toISOString()).order("start_time").limit(1),
  ]);
  if (live.error) throw live.error;
  if (bookings.error) throw bookings.error;

  const next = bookings.data[0];
  const booking = next ? { start: Date.parse(next.start_time), end: Date.parse(next.end_time) } : null;
  const today = getClubToday(now);
  const open = now >= slotTimestamp(today, settings.openingMinute) && now < slotTimestamp(today, settings.closingMinute);
  const state = live.data.length > 0 ? "playing"
    : !table.is_active || table.status !== "available" ? "unavailable"
    : !open ? "closed"
    : booking && booking.start - now <= BOOKING_BUFFER_MS ? "booked"
    : "free";

  const running = own !== null && own.session_status !== "ended";
  const recentlyEnded = own !== null && own.end_time !== null && now - Date.parse(own.end_time) < BILL_SHOWN_MS;
  let customerName = "";
  if (running) {
    const { data, error } = await supabase.from("users").select("name").eq("id", own.customer_id).single();
    if (error) throw error;
    customerName = data.name;
  }

  return {
    now,
    table: { id: table.id, name: table.name },
    ratePerMinute: settings.ratePerMinute,
    session: running ? {
      id: own.id,
      reference: own.session_reference,
      customerName,
      start: Date.parse(own.start_time),
      pausedAt: own.session_status === "paused" && own.paused_at ? Date.parse(own.paused_at) : null,
      pausedMs: Number(own.paused_duration) * 60_000,
      ratePerMinute: Number(own.hourly_rate) / 60,
    } : null,
    bill: !running && recentlyEnded ? (await describeFinished([own]))[0] : null,
    state,
    booking,
  };
}
