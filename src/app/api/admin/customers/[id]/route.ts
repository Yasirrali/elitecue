import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import type { CustomerVisit } from "@/lib/customers";
import { getSupabaseAdmin } from "@/lib/supabase";

const HISTORY_LIMIT = 50;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid customer ID." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const [bookings, sessions, tables] = await Promise.all([
      supabase.from("bookings").select("*").eq("customer_id", id).order("start_time", { ascending: false }).limit(HISTORY_LIMIT),
      supabase.from("sessions").select("*").eq("customer_id", id).order("start_time", { ascending: false }).limit(HISTORY_LIMIT),
      supabase.from("tables").select("id,name"),
    ]);
    if (bookings.error) throw bookings.error;
    if (sessions.error) throw sessions.error;
    if (tables.error) throw tables.error;

    const tableNames = new Map((tables.data ?? []).map((table) => [table.id, table.name]));
    const visits: CustomerVisit[] = [
      ...(bookings.data ?? []).map((row) => ({
        id: row.id,
        kind: "booking" as const,
        reference: row.booking_reference,
        tableName: tableNames.get(row.table_id) ?? "Table",
        start: Date.parse(row.start_time),
        minutes: Math.round(Number(row.duration) * 60),
        total: Number(row.total_price),
        status: row.booking_status,
      })),
      ...(sessions.data ?? []).map((row) => ({
        id: row.id,
        kind: "session" as const,
        reference: row.session_reference,
        tableName: tableNames.get(row.table_id) ?? "Table",
        start: Date.parse(row.start_time),
        minutes: Math.round(Number(row.total_duration)),
        total: Number(row.total_amount),
        status: row.session_status,
      })),
    ].sort((a, b) => b.start - a.start).slice(0, HISTORY_LIMIT);

    return NextResponse.json({ visits }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/customers/:id] Failed", error);
    return NextResponse.json({ error: "Unable to load this customer." }, { status: 500 });
  }
}
