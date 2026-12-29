import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { TableRow, UserRow } from "@/lib/database.types";
import { getSupabaseAdmin, syncTableRate, toApiSession } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

const startSessionSchema = z.object({
  tableId: z.string().uuid(),
  customerName: z.string().trim().min(2),
  customerEmail: z.union([z.string().email(), z.literal("")]).optional(),
  customerPhone: z.string().trim().min(1).optional(),
}).strict();

export async function GET() {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    const { data: sessions, error } = await supabase
      .from("sessions")
      .select("*")
      .in("session_status", ["active", "paused"])
      .order("start_time", { ascending: false });

    if (error) throw error;
    const sessionRows = sessions ?? [];
    const customerIds = [...new Set(sessionRows.map((session) => session.customer_id))];
    const tableIds = [...new Set(sessionRows.map((session) => session.table_id))];
    let customers: UserRow[] = [];
    let tables: TableRow[] = [];

    if (customerIds.length) {
      const result = await supabase.from("users").select("*").in("id", customerIds);
      if (result.error) throw result.error;
      customers = result.data ?? [];
    }
    if (tableIds.length) {
      const result = await supabase.from("tables").select("*").in("id", tableIds);
      if (result.error) throw result.error;
      tables = result.data ?? [];
    }

    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    const tablesById = new Map(tables.map((table) => [table.id, table]));
    return NextResponse.json({
      sessions: sessionRows.map((session) =>
        toApiSession(
          session,
          customersById.get(session.customer_id) ?? null,
          tablesById.get(session.table_id) ?? null,
        ),
      ),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load sessions" },
      { status: 500 },
    );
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
    await syncTableRate(data.tableId);
    const { data: sessionId, error: createError } = await supabase.rpc("start_session", {
      p_session_reference: `SES-${randomUUID().slice(0, 8).toUpperCase()}`,
      p_table_id: data.tableId,
      p_customer_name: data.customerName,
      p_customer_email: email,
      p_customer_phone: data.customerPhone || "N/A",
    });

    if (createError) {
      if (createError.code === "P0001" && createError.message === "table_unavailable") {
        return NextResponse.json({ error: "Table is unavailable" }, { status: 409 });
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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to start session" },
      { status: 500 },
    );
  }
}
