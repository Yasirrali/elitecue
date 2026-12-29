import { NextResponse } from "next/server";
import type { DashboardBooking, DashboardData, DashboardTable } from "@/lib/dashboard";
import type { UserRow } from "@/lib/database.types";
import { DAY_START_MINUTE, addDays, getClubToday, slotTimestamp } from "@/lib/schedule";
import { readClubSettings } from "@/lib/club-settings-server";
import { getPaymentsSince, getToCollect } from "@/lib/payments-server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

const DAYS_EACH_WAY = 6;
const UPCOMING_LIMIT = 8;

export async function GET() {
  const access = await requireApiRole(["owner", "staff"]);
  if (!access.ok) return access.response;

  try {
    const supabase = getSupabaseAdmin();
    const now = Date.now();
    const today = getClubToday(now);
    const dayStart = (date: string) => new Date(slotTimestamp(date, DAY_START_MINUTE)).toISOString();

    const [settings, tablesResult, bookingsResult, activeResult, payments, toCollect] = await Promise.all([
      readClubSettings(),
      supabase.from("tables").select("*").order("table_number", { ascending: true }),
      supabase
        .from("bookings")
        .select("*")
        .gte("start_time", dayStart(addDays(today, -DAYS_EACH_WAY)))
        .lt("start_time", dayStart(addDays(today, DAYS_EACH_WAY + 1)))
        .order("start_time", { ascending: true }),
      supabase.from("sessions").select("*").in("session_status", ["active", "paused"]),
      getPaymentsSince(slotTimestamp(today, DAY_START_MINUTE)),
      getToCollect(now),
    ]);
    if (tablesResult.error) throw tablesResult.error;
    if (bookingsResult.error) throw bookingsResult.error;
    if (activeResult.error) throw activeResult.error;

    const tableRows = (tablesResult.data ?? []).filter((table) => table.is_active);
    const bookingRows = bookingsResult.data ?? [];
    const activeSessions = activeResult.data ?? [];

    const customerIds = [...new Set([...bookingRows, ...activeSessions].map((row) => row.customer_id))];
    let customers: Pick<UserRow, "id" | "name" | "phone">[] = [];
    if (customerIds.length) {
      const result = await supabase.from("users").select("id,name,phone").in("id", customerIds);
      if (result.error) throw result.error;
      customers = result.data ?? [];
    }
    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    const tableNames = new Map((tablesResult.data ?? []).map((table) => [table.id, table.name]));

    const bookings: DashboardBooking[] = bookingRows
      .filter((row) => row.booking_status !== "cancelled")
      .map((row) => {
        const start = Date.parse(row.start_time);
        return {
          id: row.id,
          reference: row.booking_reference,
          tableId: row.table_id,
          tableName: tableNames.get(row.table_id) ?? "Table",
          customerName: row.customer_name || customersById.get(row.customer_id)?.name || "Customer",
          customerPhone: row.customer_phone || customersById.get(row.customer_id)?.phone || "",
          day: getClubToday(start),
          start,
          end: Date.parse(row.end_time),
          total: Number(row.total_price),
        };
      });
    const todayBookings = bookings.filter((booking) => booking.day === today);

    const tables: DashboardTable[] = tableRows.map((table) => {
      const session = activeSessions.find((row) => row.table_id === table.id);
      const current = todayBookings.find((booking) => booking.tableId === table.id && booking.start <= now && booking.end > now);
      const next = todayBookings.find((booking) => booking.tableId === table.id && booking.start > now);
      const base = { id: table.id, name: table.name, nextStart: next?.start ?? null };
      if (session) {
        return {
          ...base,
          state: "in_use",
          customerName: customersById.get(session.customer_id)?.name ?? "Walk-in customer",
          since: Date.parse(session.start_time),
          until: null,
        };
      }
      if (table.status === "maintenance") return { ...base, state: "maintenance", customerName: null, since: null, until: null };
      if (current) return { ...base, state: "booked", customerName: current.customerName, since: current.start, until: current.end };
      return { ...base, state: "free", customerName: null, since: null, until: null };
    });

    const openTables = tables.filter((table) => table.state !== "maintenance").length;
    const bookedMinutes = todayBookings.reduce((sum, booking) => sum + (booking.end - booking.start) / 60_000, 0);
    const openMinutes = openTables * (settings.closingMinute - settings.openingMinute);

    const data: DashboardData = {
      now,
      hours: { openingMinute: settings.openingMinute, closingMinute: settings.closingMinute },
      today,
      tables,
      todayBookings,
      upcoming: bookings.filter((booking) => booking.start > now).slice(0, UPCOMING_LIMIT),
      cancelledToday: bookingRows.filter(
        (row) => row.booking_status === "cancelled" && getClubToday(Date.parse(row.start_time)) === today,
      ).length,
      revenue: { count: payments.length, total: payments.reduce((sum, payment) => sum + Number(payment.amount), 0) },
      toCollect: { count: toCollect.length, total: toCollect.reduce((sum, item) => sum + item.amount, 0) },
      bookedShare: openMinutes ? Math.min(1, bookedMinutes / openMinutes) : 0,
      days: Array.from({ length: DAYS_EACH_WAY * 2 + 1 }, (_, index) => {
        const date = addDays(today, index - DAYS_EACH_WAY);
        const onDay = bookings.filter((booking) => booking.day === date);
        return { date, bookings: onDay.length, value: onDay.reduce((sum, booking) => sum + booking.total, 0) };
      }),
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/dashboard] Failed", error);
    return NextResponse.json({ error: "Unable to load dashboard" }, { status: 500 });
  }
}
