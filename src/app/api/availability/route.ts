import { NextRequest, NextResponse } from "next/server";
import { DAY_END_MINUTE, DAY_START_MINUTE, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

/** Public: which tables are booked and when. Never returns customer details. */
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(slotTimestamp(date, 0))) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const [tables, bookings] = await Promise.all([
      supabase.from("tables").select("id,table_number,name,status,is_active").order("table_number", { ascending: true }),
      supabase
        .from("bookings")
        .select("table_id,start_time,end_time")
        .in("booking_status", ["confirmed", "pending"])
        .lt("start_time", new Date(slotTimestamp(date, DAY_END_MINUTE)).toISOString())
        .gt("end_time", new Date(slotTimestamp(date, DAY_START_MINUTE)).toISOString()),
    ]);
    if (tables.error) throw tables.error;
    if (bookings.error) throw bookings.error;

    return NextResponse.json(
      {
        now: Date.now(),
        tables: (tables.data ?? []).map((table) => ({
          id: table.id,
          name: table.name,
          open: table.is_active && table.status !== "maintenance",
        })),
        busy: (bookings.data ?? []).map((booking) => ({
          tableId: booking.table_id,
          start: Date.parse(booking.start_time),
          end: Date.parse(booking.end_time),
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[GET /api/availability] Failed", error);
    return NextResponse.json({ error: "Unable to load availability" }, { status: 500 });
  }
}
