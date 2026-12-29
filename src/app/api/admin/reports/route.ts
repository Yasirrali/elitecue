import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/authorization";
import { readClubSettings } from "@/lib/club-settings-server";
import { fetchAll } from "@/lib/fetch-all";
import { MAX_REPORT_DAYS, type ReportData, type ReportTotals } from "@/lib/reports";
import { DAY_START_MINUTE, SLOT_MINUTES, addDays, getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

const DAY_MS = 24 * 60 * 60_000;
const HOUR_MS = 60 * 60_000;

function isDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value)) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

const emptyTotals = (): ReportTotals => ({ revenue: 0, payments: 0, value: 0, bookings: 0, cancelled: 0, minutes: 0, walkIns: 0, walkInValue: 0 });

export async function GET(request: NextRequest) {
  const access = await requireApiRole(["owner"]);
  if (!access.ok) return access.response;

  try {
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    if (!isDate(from) || !isDate(to) || from > to) {
      return NextResponse.json({ error: "Choose a start date on or before the end date." }, { status: 400 });
    }
    const dayCount = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
    if (dayCount > MAX_REPORT_DAYS) {
      return NextResponse.json({ error: "Choose a period of one year or less." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const previousFrom = addDays(from, -dayCount);
    const start = new Date(slotTimestamp(previousFrom, DAY_START_MINUTE)).toISOString();
    const end = new Date(slotTimestamp(addDays(to, 1), DAY_START_MINUTE)).toISOString();
    const [settings, tablesResult, bookings, sessions, payments] = await Promise.all([
      readClubSettings(),
      supabase.from("tables").select("id,name,is_active").order("table_number", { ascending: true }),
      fetchAll((first, last) => supabase
        .from("bookings").select("table_id,start_time,end_time,total_price,booking_status")
        .gte("start_time", start).lt("start_time", end).order("id").range(first, last)),
      fetchAll((first, last) => supabase
        .from("sessions").select("start_time,total_amount")
        .eq("session_status", "ended").gte("start_time", start).lt("start_time", end).order("id").range(first, last)),
      fetchAll((first, last) => supabase
        .from("payments").select("amount,paid_at")
        .eq("payment_status", "paid").gte("paid_at", start).lt("paid_at", end).order("id").range(first, last)),
    ]);
    if (tablesResult.error) throw tablesResult.error;

    const totals = emptyTotals();
    const previous = emptyTotals();
    const days: ReportData["days"] = Array.from({ length: dayCount }, (_, index) => ({
      date: addDays(from, index), bookings: 0, cancelled: 0, minutes: 0, value: 0, walkInValue: 0, revenue: 0,
    }));
    const daysByDate = new Map(days.map((day) => [day.date, day]));
    const tables = new Map((tablesResult.data ?? []).map((table) => [table.id, {
      id: table.id, name: table.name, active: table.is_active, bookings: 0, minutes: 0, value: 0,
    }]));
    const hourMinutes = new Map<number, number>();

    for (const booking of bookings) {
      const startsAt = Date.parse(booking.start_time);
      const endsAt = Date.parse(booking.end_time);
      const date = getClubToday(startsAt);
      const day = daysByDate.get(date);
      const sums = day ? totals : previous;
      if (booking.booking_status === "cancelled") {
        sums.cancelled += 1;
        if (day) day.cancelled += 1;
        continue;
      }
      const minutes = (endsAt - startsAt) / 60_000;
      const value = Number(booking.total_price);
      sums.bookings += 1;
      sums.minutes += minutes;
      sums.value += value;
      if (!day) continue;

      day.bookings += 1;
      day.minutes += minutes;
      day.value += value;
      const table = tables.get(booking.table_id);
      if (table) {
        table.bookings += 1;
        table.minutes += minutes;
        table.value += value;
      }
      const midnight = slotTimestamp(date, 0);
      for (let time = startsAt; time < endsAt; time += SLOT_MINUTES * 60_000) {
        const hour = Math.floor((time - midnight) / HOUR_MS);
        hourMinutes.set(hour, (hourMinutes.get(hour) ?? 0) + SLOT_MINUTES);
      }
    }
    for (const session of sessions) {
      const day = daysByDate.get(getClubToday(Date.parse(session.start_time)));
      const sums = day ? totals : previous;
      const value = Number(session.total_amount);
      sums.walkIns += 1;
      sums.walkInValue += value;
      if (day) day.walkInValue += value;
    }

    for (const payment of payments) {
      const day = payment.paid_at ? daysByDate.get(getClubToday(Date.parse(payment.paid_at))) : undefined;
      const sums = day ? totals : previous;
      sums.payments += 1;
      sums.revenue += Number(payment.amount);
      if (day) day.revenue += Number(payment.amount);
    }

    const listedTables = [...tables.values()].filter((table) => table.active || table.bookings > 0);
    const openMinutes = dayCount * (settings.closingMinute - settings.openingMinute);
    const firstHour = Math.floor(settings.openingMinute / 60);
    const lastHour = Math.ceil(settings.closingMinute / 60) - 1;
    const data: ReportData = {
      from,
      to,
      totals,
      previous,
      days,
      hours: Array.from({ length: lastHour - firstHour + 1 }, (_, index) => {
        const hour = firstHour + index;
        const capacity = dayCount * listedTables.length * 60;
        return { hour, share: capacity ? Math.min(1, (hourMinutes.get(hour) ?? 0) / capacity) : 0 };
      }),
      tables: listedTables.map(({ id, name, bookings: count, minutes, value }) => ({
        id, name, bookings: count, minutes, value, share: Math.min(1, minutes / openMinutes),
      })),
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/reports] Failed", error);
    return NextResponse.json({ error: "Unable to load the report." }, { status: 500 });
  }
}
