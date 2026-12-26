import { NextResponse } from "next/server";
import type { Database } from "@/lib/database.types";
import { getSupabaseAdmin, toApiTable } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

const initialTables = [
  { table_number: 1, name: "Table 01", hourly_rate: 2200, status: "available", is_active: true },
  { table_number: 2, name: "Table 02", hourly_rate: 2200, status: "reserved", is_active: true },
  { table_number: 3, name: "Table 03", hourly_rate: 2600, status: "occupied", is_active: true },
  { table_number: 4, name: "Table 04", hourly_rate: 2200, status: "available", is_active: true },
] satisfies Database["public"]["Tables"]["tables"]["Insert"][];

export async function POST() {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    const { data: tables, error: tablesError } = await supabase
      .from("tables")
      .upsert(initialTables, { onConflict: "table_number" })
      .select("*")
      .order("table_number", { ascending: true });

    if (tablesError) throw tablesError;

    const { error: settingsError } = await supabase.from("settings").upsert(
      {
        id: "club",
        club_name: "Elite Break",
        currency: "PKR",
        timezone: "Asia/Karachi",
        opening_hours: { open: "10:00", close: "02:00" },
      },
      { onConflict: "id" },
    );
    if (settingsError) throw settingsError;

    return NextResponse.json({
      ok: true,
      message: "Four tables and settings created.",
      tables: (tables ?? []).map(toApiTable),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Database seed failed" },
      { status: 500 },
    );
  }
}
