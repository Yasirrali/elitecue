import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { availabilityChanged } from "@/lib/availability-server";
import type { TableRow } from "@/lib/database.types";
import { getSupabaseAdmin, toApiTable } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";
import { tableNameSchema } from "@/lib/tables";

const tableUpdateSchema = z.object({
  tableNumber: z.number().int().positive().optional(),
  name: tableNameSchema.optional(),
  status: z.enum(["available", "occupied", "reserved", "maintenance"]).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one table field to update.");

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid table ID" }, { status: 400 });
    }

    const parsed = tableUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid table update" }, { status: 400 });
    }

    const values: Partial<Pick<TableRow, "table_number" | "name" | "status" | "is_active">> = {};
    if (parsed.data.tableNumber !== undefined) values.table_number = parsed.data.tableNumber;
    if (parsed.data.name !== undefined) values.name = parsed.data.name;
    if (parsed.data.status !== undefined) values.status = parsed.data.status;
    if (parsed.data.isActive !== undefined) values.is_active = parsed.data.isActive;

    const supabase = getSupabaseAdmin();
    if (values.status !== undefined || values.is_active !== undefined) {
      // Freeing or closing a table mid-game would let a second session start on it.
      const { data: live, error: liveError } = await supabase.from("sessions").select("id").eq("table_id", id).in("session_status", ["active", "paused"]).limit(1);
      if (liveError) throw liveError;
      if (live.length) return NextResponse.json({ error: "Someone is playing on this table. Stop the session in Live Sessions first." }, { status: 409 });
    }
    if (values.name !== undefined) {
      const { data: tables, error: namesError } = await supabase.from("tables").select("id,name");
      if (namesError) throw namesError;
      const wanted = values.name.toLowerCase();
      if (tables.some((table) => table.id !== id && table.name.toLowerCase() === wanted)) {
        return NextResponse.json({ error: `There is already a table called ${values.name}.` }, { status: 409 });
      }
    }

    const { data, error } = await supabase
      .from("tables")
      .update(values)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    availabilityChanged();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Table not found" }, { status: 404 });
    return NextResponse.json({ table: toApiTable(data) });
  } catch (error) {
    console.error("[PATCH /api/tables/:id] Failed", error);
    return NextResponse.json({ error: "Unable to update the table. Please try again." }, { status: 500 });
  }
}
