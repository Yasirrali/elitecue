import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { availabilityChanged } from "@/lib/availability-server";
import { fetchByIds } from "@/lib/fetch-all";
import { getFinishedSessions } from "@/lib/payments-server";
import { DAY_START_MINUTE, addDays, getClubToday, slotTimestamp } from "@/lib/schedule";
import type { FloorData, FloorTable } from "@/lib/sessions";
import { getSupabaseAdmin, syncTableRate, toApiSession } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";
import { readClubSettings } from "@/lib/club-settings-server";

const startSessionSchema = z.object({
  tableId: z.string().uuid(),
  customerName: z.string().trim().min(2, "Enter the customer’s name."),
  customerEmail: z.union([z.string().email(), z.literal("")]).optional(),
  customerPhone: z.string().trim().min(1).optional(),
}).strict();

/** Every table with its live session and next booking, plus today's finished sessions. */
export async function GET() {
  const access = await requireApiRole(["owner"]);
  if (!access.ok) return access.response;

  try {
    const now = Date.now();
    const today = getClubToday(now);
    const supabase = getSupabaseAdmin();
    const [tablesResult, sessionsResult, bookingsResult, finished] = await Promise.all([
      supabase.from("tables").select("*").order("table_number"),
      supabase.from("sessions").select("*").in("session_status", ["active", "paused"]),
      supabase.from("bookings").select("*")
        .in("booking_status", ["confirmed", "pending"])
        .gt("end_time", new Date(now).toISOString())
        .lt("start_time", new Date(slotTimestamp(addDays(today, 1), DAY_START_MINUTE)).toISOString())
        .order("start_time"),
      getFinishedSessions(slotTimestamp(today, DAY_START_MINUTE)),
    ]);
    if (tablesResult.error) throw tablesResult.error;
    if (sessionsResult.error) throw sessionsResult.error;
    if (bookingsResult.error) throw bookingsResult.error;
    const sessions = sessionsResult.data;
    const bookings = bookingsResult.data;
    const customers = await fetchByIds([...sessions, ...bookings].map((row) => row.customer_id), (ids) => supabase.from("users").select("id,name").in("id", ids));
    const names = new Map(customers.map((customer) => [customer.id, customer.name]));

    const tables = tablesResult.data.flatMap((table): FloorTable[] => {
      const session = sessions.find((row) => row.table_id === table.id);
      const booking = bookings.find((row) => row.table_id === table.id);
      if (!table.is_active && !session) return [];
      return [{
        id: table.id,
        name: table.name,
        status: table.status,
        session: session ? {
          id: session.id,
          reference: session.session_reference,
          customerName: names.get(session.customer_id) ?? "Walk-in customer",
          start: Date.parse(session.start_time),
          pausedAt: session.session_status === "paused" && session.paused_at ? Date.parse(session.paused_at) : null,
          pausedMs: Number(session.paused_duration) * 60_000,
          ratePerMinute: Number(session.hourly_rate) / 60,
        } : null,
        booking: booking ? {
          customerName: booking.customer_name || names.get(booking.customer_id) || "Customer",
          start: Date.parse(booking.start_time),
          end: Date.parse(booking.end_time),
        } : null,
      }];
    });
    const data: FloorData = { now, tables, finished };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/sessions] Failed", error);
    return NextResponse.json({ error: "Unable to load live sessions." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const parsed = startSessionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid session" }, { status: 400 });
    }

    const data = parsed.data;
    const email = data.customerEmail?.trim().toLowerCase() || `walkin-${randomUUID()}@local.club`;
    const supabase = getSupabaseAdmin();
    await syncTableRate(data.tableId, (await readClubSettings()).ratePerMinute);
    const { data: sessionId, error: createError } = await supabase.rpc("start_session", {
      p_session_reference: `SES-${randomUUID().slice(0, 8).toUpperCase()}`,
      p_table_id: data.tableId,
      p_customer_name: data.customerName,
      p_customer_email: email,
      p_customer_phone: data.customerPhone || "N/A",
    });
    availabilityChanged();

    if (createError) {
      if (createError.code === "P0001" && createError.message === "table_unavailable") {
        return NextResponse.json({ error: "This table isn’t free any more." }, { status: 409 });
      }
      throw createError;
    }
    if (!sessionId) throw new Error("Session was not created");

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .select("*")
      .eq("id", sessionId)
      .single();
    if (sessionError) throw sessionError;

    const [customerResult, tableResult] = await Promise.all([
      supabase.from("users").select("*").eq("id", session.customer_id).single(),
      supabase.from("tables").select("*").eq("id", session.table_id).single(),
    ]);
    if (customerResult.error) throw customerResult.error;
    if (tableResult.error) throw tableResult.error;

    return NextResponse.json(
      { session: toApiSession(session, customerResult.data, tableResult.data) },
      { status: 201 },
    );
  } catch (error) {
    console.error("[POST /api/sessions] Failed", error);
    return NextResponse.json({ error: "Unable to start the session. Please try again." }, { status: 500 });
  }
}
