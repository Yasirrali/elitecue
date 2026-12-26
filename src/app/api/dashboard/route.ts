import { NextResponse } from "next/server";
import type { TableRow, UserRow } from "@/lib/database.types";
import { getClubDayRange } from "@/lib/booking";
import { getSupabaseAdmin, toApiBooking, toApiSession, toApiTable } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

export async function GET() {
  try {
    const access = await requireApiRole(["owner", "staff"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    const day = getClubDayRange();
    const [tablesResult, bookingsResult, sessionsResult, paymentsResult] = await Promise.all([
      supabase.from("tables").select("*").order("table_number", { ascending: true }),
      supabase.from("bookings").select("*").eq("booking_date", day.date).order("start_time", { ascending: true }),
      supabase.from("sessions").select("*").in("session_status", ["active", "paused"]),
      supabase
        .from("payments")
        .select("amount")
        .eq("payment_status", "paid")
        .gte("paid_at", day.start.toISOString())
        .lt("paid_at", day.end.toISOString()),
    ]);

    if (tablesResult.error) throw tablesResult.error;
    if (bookingsResult.error) throw bookingsResult.error;
    if (sessionsResult.error) throw sessionsResult.error;
    if (paymentsResult.error) throw paymentsResult.error;

    const tables: TableRow[] = tablesResult.data ?? [];
    const bookings = bookingsResult.data ?? [];
    const sessions = sessionsResult.data ?? [];
    const tableIds = [...new Set([
      ...bookings.map((booking) => booking.table_id),
      ...sessions.map((session) => session.table_id),
    ])];
    const customerIds = [...new Set([
      ...bookings.map((booking) => booking.customer_id),
      ...sessions.map((session) => session.customer_id),
    ])];
    let relatedTables: TableRow[] = tables;
    let customers: UserRow[] = [];

    if (tableIds.some((id) => !tables.some((table) => table.id === id))) {
      const result = await supabase.from("tables").select("*").in("id", tableIds);
      if (result.error) throw result.error;
      relatedTables = result.data ?? [];
    }
    if (customerIds.length) {
      const result = await supabase.from("users").select("*").in("id", customerIds);
      if (result.error) throw result.error;
      customers = result.data ?? [];
    }

    const tablesById = new Map(relatedTables.map((table) => [table.id, table]));
    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    const revenue = (paymentsResult.data ?? []).reduce((sum, payment) => sum + Number(payment.amount), 0);

    return NextResponse.json({
      revenue,
      todayBookings: bookings.length,
      activeSessions: sessions.length,
      tables: tables.map(toApiTable),
      bookings: bookings.map((booking) =>
        toApiBooking(
          booking,
          customersById.get(booking.customer_id) ?? null,
          tablesById.get(booking.table_id) ?? null,
        ),
      ),
      sessions: sessions.map((session) =>
        toApiSession(
          session,
          customersById.get(session.customer_id) ?? null,
          tablesById.get(session.table_id) ?? null,
        ),
      ),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load dashboard" },
      { status: 500 },
    );
  }
}
