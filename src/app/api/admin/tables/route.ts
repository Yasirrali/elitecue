import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { availabilityChanged } from "@/lib/availability-server";
import { readClubSettings } from "@/lib/club-settings-server";
import { fetchAll, fetchByIds } from "@/lib/fetch-all";
import { DAY_START_MINUTE, getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";
import { tableNameSchema, type TablesData } from "@/lib/tables";

const newTableSchema = z.object({ name: tableNameSchema }).strict();

export async function GET() {
  const access = await requireApiRole(["owner", "staff"]);
  if (!access.ok) return access.response;

  try {
    const now = Date.now();
    const today = getClubToday(now);
    const supabase = getSupabaseAdmin();
    const [tablesResult, sessionsResult, bookings] = await Promise.all([
      supabase.from("tables").select("*").order("table_number"),
      supabase.from("sessions").select("*").in("session_status", ["active", "paused"]),
      fetchAll((from, to) => supabase.from("bookings").select("*")
        .in("booking_status", ["confirmed", "pending", "completed"])
        .gte("start_time", new Date(slotTimestamp(today, DAY_START_MINUTE)).toISOString())
        .order("start_time").order("id").range(from, to)),
    ]);
    if (tablesResult.error) throw tablesResult.error;
    if (sessionsResult.error) throw sessionsResult.error;

    const next = new Map(tablesResult.data.map((table) => [
      table.id,
      bookings.find((row) => row.table_id === table.id && row.booking_status !== "completed" && Date.parse(row.end_time) > now),
    ]));
    const customers = await fetchByIds(
      [...sessionsResult.data, ...[...next.values()].flatMap((row) => row ?? [])].map((row) => row.customer_id),
      (ids) => supabase.from("users").select("id,name").in("id", ids),
    );
    const names = new Map(customers.map((customer) => [customer.id, customer.name]));

    const data: TablesData = {
      now,
      tables: tablesResult.data.map((table) => {
        const session = sessionsResult.data.find((row) => row.table_id === table.id);
        const booking = next.get(table.id);
        const own = bookings.filter((row) => row.table_id === table.id);
        return {
          id: table.id,
          number: table.table_number,
          name: table.name,
          status: table.status,
          hidden: !table.is_active,
          playing: session ? { customerName: names.get(session.customer_id) || "Walk-in customer", start: Date.parse(session.start_time) } : null,
          booking: booking ? {
            customerName: booking.customer_name || names.get(booking.customer_id) || "Customer",
            start: Date.parse(booking.start_time),
            end: Date.parse(booking.end_time),
          } : null,
          bookingsToday: own.filter((row) => getClubToday(Date.parse(row.start_time)) === today).length,
          upcoming: own.filter((row) => row.booking_status !== "completed" && Date.parse(row.end_time) > now).length,
        };
      }),
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/tables] Failed", error);
    return NextResponse.json({ error: "Unable to load tables." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const access = await requireApiRole(["owner"]);
  if (!access.ok) return access.response;

  try {
    const parsed = newTableSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid table." }, { status: 400 });

    const { name } = parsed.data;
    const supabase = getSupabaseAdmin();
    const { data: tables, error } = await supabase.from("tables").select("name,table_number");
    if (error) throw error;
    if (tables.some((table) => table.name.toLowerCase() === name.toLowerCase())) {
      return NextResponse.json({ error: `There is already a table called ${name}.` }, { status: 409 });
    }

    const { error: insertError } = await supabase.from("tables").insert({
      name,
      table_number: Math.max(0, ...tables.map((table) => table.table_number)) + 1,
      hourly_rate: (await readClubSettings()).ratePerMinute * 60,
    });
    availabilityChanged();
    if (insertError?.code === "23505") return NextResponse.json({ error: "Another table was just added. Please try again." }, { status: 409 });
    if (insertError) throw insertError;
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/tables] Failed", error);
    return NextResponse.json({ error: "Unable to add the table. Please try again." }, { status: 500 });
  }
}
