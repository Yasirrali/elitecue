import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import type { TableRow } from "@/lib/database.types";
import { getSupabaseAdmin, toApiTable } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

const tableUpdateSchema = z.object({
  tableNumber: z.number().int().positive().optional(),
  name: z.string().trim().min(1).optional(),
  hourlyRate: z.number().nonnegative().optional(),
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

    const values: Partial<Pick<TableRow, "table_number" | "name" | "hourly_rate" | "status" | "is_active">> = {};
    if (parsed.data.tableNumber !== undefined) values.table_number = parsed.data.tableNumber;
    if (parsed.data.name !== undefined) values.name = parsed.data.name;
    if (parsed.data.hourlyRate !== undefined) values.hourly_rate = parsed.data.hourlyRate;
    if (parsed.data.status !== undefined) values.status = parsed.data.status;
    if (parsed.data.isActive !== undefined) values.is_active = parsed.data.isActive;

    const { data, error } = await getSupabaseAdmin()
      .from("tables")
      .update(values)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Table not found" }, { status: 404 });
    return NextResponse.json({ table: toApiTable(data) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update table" },
      { status: 500 },
    );
  }
}
