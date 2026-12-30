import { NextResponse } from "next/server";
import { availabilityChanged } from "@/lib/availability-server";
import type { Database } from "@/lib/database.types";
import { getSupabaseAdmin, toApiTable } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";
import { DEFAULT_SETTINGS } from "@/lib/club-settings";

const hourlyRate = DEFAULT_SETTINGS.ratePerMinute * 60;

const initialTables = [
  { table_number: 1, name: "Table 01", hourly_rate: hourlyRate, status: "available", is_active: true },
  { table_number: 2, name: "Table 02", hourly_rate: hourlyRate, status: "available", is_active: true },
  { table_number: 3, name: "Table 03", hourly_rate: hourlyRate, status: "available", is_active: true },
  { table_number: 4, name: "Table 04", hourly_rate: hourlyRate, status: "available", is_active: true },
] satisfies Database["public"]["Tables"]["tables"]["Insert"][];

export async function POST() {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    // Only fill in what is missing, so live tables and saved settings are never reset.
    const { error: seedError } = await supabase
      .from("tables")
      .upsert(initialTables, { onConflict: "table_number", ignoreDuplicates: true });
    availabilityChanged();
    if (seedError) throw seedError;

    const { data: tables, error: tablesError } = await supabase
      .from("tables")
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
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (settingsError) throw settingsError;

    return NextResponse.json({
      ok: true,
      message: "Any missing tables and settings were created.",
      tables: (tables ?? []).map(toApiTable),
    });
  } catch (error) {
    console.error("[POST /api/seed] Failed", error);
    return NextResponse.json({ error: "Unable to create the tables. Please try again." }, { status: 500 });
  }
}
